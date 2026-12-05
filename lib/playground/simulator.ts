/**
 * DevOps Playground simulator.
 *
 * A deterministic, in-memory model of a Linux shell, a Git repository and a Docker host.
 * SAFETY: user input is parsed by the small interpreter below and only ever changes this
 * plain JavaScript object. Nothing is passed to eval, a shell, child_process or the OS.
 * The same code runs in the browser (interactive output) and on the server (validation).
 */

export type FsNode = { type: 'dir'; mode: string } | { type: 'file'; mode: string; content: string }

export interface GitCommit {
  id: string
  message: string
  parent: string | null
  snapshot: Record<string, string>
}
export interface GitRepo {
  branch: string
  branches: Record<string, string | null>
  commits: Record<string, GitCommit>
  staged: Record<string, string | null> // path → content (null = staged deletion)
  config: Record<string, string>
  remotes: Record<string, string>
}
export interface DockerImage {
  repository: string
  tag: string
  id: string
  size: string
}
export interface DockerContainer {
  id: string
  name: string
  image: string
  status: 'running' | 'exited'
  ports: string
  command: string
}

export interface SimState {
  user: string
  host: string
  cwd: string
  fs: Record<string, FsNode>
  env: Record<string, string>
  repos: Record<string, GitRepo> // repo root path → repo
  images: DockerImage[]
  containers: DockerContainer[]
  history: string[]
  outputs: string[] // every output printed (used by "outputContains" validation)
  counter: number // deterministic id source
}

export interface RunResult {
  output: string
  clear?: boolean
  error?: boolean
}

export const MAX_INPUT = 500
const HOME = '/home/student'

// ───────────────────────────── State ─────────────────────────────

export function createState(initial?: Partial<{ files: Record<string, string>; dirs: string[]; cwd: string; images: string[]; gitInit: string[] }>): SimState {
  const s: SimState = {
    user: 'student',
    host: 'devops-lab',
    cwd: HOME,
    fs: {
      '/': { type: 'dir', mode: 'drwxr-xr-x' },
      '/home': { type: 'dir', mode: 'drwxr-xr-x' },
      [HOME]: { type: 'dir', mode: 'drwxr-xr-x' },
      '/etc': { type: 'dir', mode: 'drwxr-xr-x' },
      '/etc/hostname': { type: 'file', mode: '-rw-r--r--', content: 'devops-lab\n' },
      '/etc/os-release': { type: 'file', mode: '-rw-r--r--', content: 'NAME="Ubuntu"\nVERSION="24.04 LTS (Noble Numbat)"\nID=ubuntu\n' },
      '/tmp': { type: 'dir', mode: 'drwxrwxrwt' },
      '/var': { type: 'dir', mode: 'drwxr-xr-x' },
      '/var/log': { type: 'dir', mode: 'drwxr-xr-x' },
      '/var/log/syslog': {
        type: 'file',
        mode: '-rw-r-----',
        content: 'Jan 10 09:00:01 devops-lab systemd[1]: Started nginx.service.\nJan 10 09:05:12 devops-lab sshd[812]: Accepted publickey for student\nJan 10 09:07:44 devops-lab kernel: [  301.2] eth0: link up\n',
      },
    },
    env: { HOME, USER: 'student', SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin' },
    repos: {},
    images: [],
    containers: [],
    history: [],
    outputs: [],
    counter: 0,
  }
  for (const d of initial?.dirs ?? []) mkdirp(s, abs(s, d))
  for (const [p, content] of Object.entries(initial?.files ?? {})) {
    const full = abs(s, p)
    mkdirp(s, parent(full))
    s.fs[full] = { type: 'file', mode: '-rw-r--r--', content }
  }
  for (const img of initial?.images ?? []) addImage(s, img)
  for (const r of initial?.gitInit ?? []) {
    const root = abs(s, r)
    mkdirp(s, root)
    const repo = newRepo()
    s.repos[root] = repo
    // Files that already exist in the repo become an "Initial commit", like a freshly cloned project.
    const snapshot = workingTree(s, root)
    if (Object.keys(snapshot).length) {
      const id = nextId(s, 7)
      repo.commits[id] = { id, message: 'Initial commit', parent: null, snapshot }
      repo.branches.main = id
    }
  }
  if (initial?.cwd) s.cwd = abs(s, initial.cwd)
  return s
}

function newRepo(): GitRepo {
  return { branch: 'main', branches: { main: null }, commits: {}, staged: {}, config: {}, remotes: {} }
}

function nextId(s: SimState, len = 7): string {
  s.counter += 1
  // Deterministic pseudo-hash so the same commands always give the same ids.
  let h = 2166136261 ^ s.counter
  for (const ch of s.history.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0').repeat(2).slice(0, len)
}

// ───────────────────────────── Paths & FS helpers ─────────────────────────────

export function normalize(path: string): string {
  const parts: string[] = []
  for (const p of path.split('/')) {
    if (!p || p === '.') continue
    if (p === '..') parts.pop()
    else parts.push(p)
  }
  return '/' + parts.join('/')
}

export function abs(s: SimState, p: string): string {
  if (p === '~' || p.startsWith('~/')) p = HOME + p.slice(1)
  return normalize(p.startsWith('/') ? p : `${s.cwd}/${p}`)
}

function parent(p: string): string {
  return normalize(p + '/..')
}
function base(p: string): string {
  return p.split('/').filter(Boolean).pop() ?? '/'
}
function mkdirp(s: SimState, p: string) {
  const parts = p.split('/').filter(Boolean)
  let cur = ''
  for (const part of parts) {
    cur += '/' + part
    if (!s.fs[cur]) s.fs[cur] = { type: 'dir', mode: 'drwxr-xr-x' }
  }
}
function children(s: SimState, dir: string): string[] {
  const prefix = dir === '/' ? '/' : dir + '/'
  return Object.keys(s.fs)
    .filter((k) => k !== dir && k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
    .map((k) => k.slice(prefix.length))
    .sort()
}
function isDir(s: SimState, p: string) {
  return s.fs[p]?.type === 'dir'
}
function readFile(s: SimState, p: string): string | null {
  const n = s.fs[p]
  return n?.type === 'file' ? n.content : null
}

// ───────────────────────────── Parsing ─────────────────────────────

/** Splits a command line into words, honouring single/double quotes and $VAR expansion. */
export function tokenize(line: string, env: Record<string, string> = {}): string[] {
  const out: string[] = []
  let cur = ''
  let quote: '"' | "'" | null = null
  let has = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quote) {
      if (c === quote) quote = null
      else if (c === '$' && quote === '"') {
        const m = /^\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/.exec(line.slice(i))
        if (m) {
          cur += env[m[1]!] ?? ''
          i += m[0].length - 1
        } else cur += c
      } else cur += c
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      has = true
    } else if (c === ' ' || c === '\t') {
      if (cur || has) out.push(cur)
      cur = ''
      has = false
    } else if (c === '$') {
      const m = /^\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/.exec(line.slice(i))
      if (m) {
        cur += env[m[1]!] ?? ''
        i += m[0].length - 1
        has = true
      } else cur += c
    } else cur += c
  }
  if (quote) throw new Error('unterminated quote')
  if (cur || has) out.push(cur)
  return out
}

/** Splits on &&, ; and | outside quotes. Returns segments with the operator that follows each. */
function splitOps(line: string): { text: string; op: '&&' | ';' | '|' | null }[] {
  const out: { text: string; op: '&&' | ';' | '|' | null }[] = []
  let cur = ''
  let quote: string | null = null
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quote) {
      if (c === quote) quote = null
      cur += c
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      cur += c
    } else if (c === '&' && line[i + 1] === '&') {
      out.push({ text: cur.trim(), op: '&&' })
      cur = ''
      i++
    } else if (c === '|' && line[i + 1] !== '|') {
      out.push({ text: cur.trim(), op: '|' })
      cur = ''
    } else if (c === ';') {
      out.push({ text: cur.trim(), op: ';' })
      cur = ''
    } else cur += c
  }
  out.push({ text: cur.trim(), op: null })
  return out.filter((seg) => seg.text.length > 0)
}

// ───────────────────────────── Public entry ─────────────────────────────

/** Runs one line of input. Mutates `s` and returns what the terminal should print. */
export function run(s: SimState, input: string): RunResult {
  const line = input.trim()
  if (!line) return { output: '' }
  if (line.length > MAX_INPUT) return { output: `Input too long (max ${MAX_INPUT} characters).`, error: true }
  s.history.push(line)
  if (s.history.length > 500) s.history.shift()

  const segments = splitOps(line)
  let output = ''
  let lastOk = true
  let stdin: string | null = null
  let clear = false
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!
    const prevOp = i > 0 ? segments[i - 1]!.op : null
    if (prevOp === '&&' && !lastOk) break
    const r = runOne(s, seg.text, prevOp === '|' ? stdin : null)
    if (r.clear) clear = true
    lastOk = !r.error
    if (seg.op === '|') {
      stdin = r.output
      continue
    }
    stdin = null
    if (r.output) output += (output ? '\n' : '') + r.output
  }
  if (output) {
    s.outputs.push(output)
    if (s.outputs.length > 200) s.outputs.shift()
  }
  return { output, clear, error: !lastOk }
}

const err = (msg: string): RunResult => ({ output: msg, error: true })
const ok = (output = ''): RunResult => ({ output })

function runOne(s: SimState, text: string, stdin: string | null): RunResult {
  // Variable assignment: NAME=value
  const assign = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(text)
  if (assign && !text.includes(' ')) {
    s.env[assign[1]!] = tokenize(assign[2]!, s.env).join(' ')
    return ok()
  }
  // Output redirection: cmd > file / cmd >> file
  let redirect: { file: string; append: boolean } | null = null
  const rm = /^(.*?)\s*(>>?)\s*([^\s>]+)\s*$/.exec(text)
  if (rm && !/^\s*$/.test(rm[1]!) && !/['"]/.test(rm[3]!)) {
    text = rm[1]!
    redirect = { file: rm[3]!, append: rm[2] === '>>' }
  }
  let words: string[]
  try {
    words = tokenize(text, s.env)
  } catch {
    return err('bash: syntax error: unterminated quote')
  }
  if (!words.length) return ok()
  if (words[0] === 'sudo') {
    words = words.slice(1)
    if (!words.length) return err('usage: sudo command')
  }
  const [cmd, ...args] = words as [string, ...string[]]
  const handler: Handler | undefined = cmd.startsWith('./') ? (st) => execLocal(st, cmd) : COMMANDS[cmd]
  const result: RunResult = handler
    ? handler(s, args, stdin)
    : err(`${cmd}: command not found in the simulator. Type "help" to see the supported commands.`)
  if (redirect && !result.error) {
    const target = abs(s, redirect.file)
    if (!isDir(s, parent(target))) return err(`bash: ${redirect.file}: No such file or directory`)
    if (isDir(s, target)) return err(`bash: ${redirect.file}: Is a directory`)
    const prev = redirect.append ? (readFile(s, target) ?? '') : ''
    s.fs[target] = { type: 'file', mode: s.fs[target]?.mode ?? '-rw-r--r--', content: prev + (result.output ? result.output + '\n' : '') }
    return ok()
  }
  return result
}

// ───────────────────────────── Commands ─────────────────────────────

type Handler = (s: SimState, args: string[], stdin: string | null) => RunResult

const flags = (args: string[]) => new Set(args.filter((a) => a.startsWith('-')).flatMap((a) => (a.startsWith('--') ? [a] : a.slice(1).split('').map((c) => '-' + c))))
const operands = (args: string[]) => args.filter((a) => !a.startsWith('-'))

const HELP = `Supported commands (simulated — nothing runs on a real machine):
  Files      pwd  ls [-la]  cd  mkdir [-p]  touch  cat  echo  rm [-r]  cp  mv  head  tail  wc  grep  find  chmod
  System     whoami  hostname  date  uname [-a]  ps  df -h  free -h  uptime  env  export  history  clear  which
  Services   systemctl status|start|stop|restart <svc>  apt install <pkg>
  Network    ip a  ping <host>  curl <url>  nslookup <host>  dig <host>  ss -tuln
  Scripts    bash <file>  ./<file>   (runs the lines of a script in the simulator)
  Git        git init|status|add|commit -m|log [--oneline]|branch|checkout [-b]|switch [-c]|merge|config|remote|push|diff
  Docker     docker images|ps [-a]|pull|build -t|run [-d] [--name] [-p]|stop|start|rm [-f]|rmi|logs|exec  docker compose up|down|ps
Tips: use && and ; to chain commands, | to pipe into grep/wc/head/tail/sort, > and >> to write files.`

const COMMANDS: Record<string, Handler> = {
  help: () => ok(HELP),
  clear: () => ({ output: '', clear: true }),
  pwd: (s) => ok(s.cwd),
  whoami: (s) => ok(s.user),
  hostname: (s) => ok(s.host),
  date: () => ok('Mon Jan 12 09:30:00 UTC 2026'),
  uptime: () => ok(' 09:30:00 up 3 days,  2:14,  1 user,  load average: 0.08, 0.05, 0.01'),
  uname: (_s, a) => ok(flags(a).has('-a') ? 'Linux devops-lab 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux' : 'Linux'),
  history: (s) => ok(s.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join('\n')),
  env: (s) => ok(Object.entries(s.env).map(([k, v]) => `${k}=${v}`).join('\n')),
  export: (s, a) => {
    for (const pair of a) {
      const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(pair)
      if (m) s.env[m[1]!] = m[2]!
    }
    return ok()
  },
  which: (_s, a) => (a[0] && COMMANDS[a[0]] ? ok(`/usr/bin/${a[0]}`) : { output: '', error: true }),
  ps: () => ok('    PID TTY          TIME CMD\n      1 ?        00:00:02 systemd\n    812 ?        00:00:00 sshd\n    901 ?        00:00:00 nginx\n   1204 pts/0    00:00:00 bash\n   1301 pts/0    00:00:00 ps'),
  df: () => ok('Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1        40G   12G   26G  32% /\ntmpfs           2.0G     0  2.0G   0% /dev/shm'),
  free: () => ok('               total        used        free      shared  buff/cache   available\nMem:           3.8Gi       1.1Gi       1.9Gi        12Mi       0.8Gi       2.5Gi\nSwap:          1.0Gi          0B       1.0Gi'),

  echo: (_s, a) => {
    const noNl = a[0] === '-n'
    return ok((noNl ? a.slice(1) : a).join(' '))
  },

  cd: (s, a) => {
    const target = abs(s, a[0] ?? '~')
    if (!s.fs[target]) return err(`cd: ${a[0]}: No such file or directory`)
    if (!isDir(s, target)) return err(`cd: ${a[0]}: Not a directory`)
    s.cwd = target
    return ok()
  },

  ls: (s, a) => {
    const f = flags(a)
    const targets = operands(a)
    const paths = targets.length ? targets : ['.']
    const blocks: string[] = []
    for (const t of paths) {
      const p = abs(s, t)
      const node = s.fs[p]
      if (!node) return err(`ls: cannot access '${t}': No such file or directory`)
      let names = node.type === 'dir' ? children(s, p) : [base(p)]
      if (!f.has('-a')) names = names.filter((n) => !n.startsWith('.'))
      else if (node.type === 'dir') names = ['.', '..', ...names]
      const fmt = (n: string) => {
        const full = n === '.' ? p : n === '..' ? parent(p) : node.type === 'dir' ? normalize(`${p}/${n}`) : p
        const nd = s.fs[full]
        if (!f.has('-l')) return nd?.type === 'dir' ? `${n}/` : n
        const size = nd?.type === 'file' ? nd.content.length : 4096
        return `${nd?.mode ?? 'drwxr-xr-x'} 1 ${s.user} ${s.user} ${String(size).padStart(5)} Jan 12 09:30 ${n}`
      }
      const body = f.has('-l') ? names.map(fmt).join('\n') : names.map(fmt).join('  ')
      blocks.push(paths.length > 1 ? `${t}:\n${body}` : body)
    }
    return ok(blocks.join('\n\n'))
  },

  mkdir: (s, a) => {
    const f = flags(a)
    const names = operands(a)
    if (!names.length) return err('mkdir: missing operand')
    for (const n of names) {
      const p = abs(s, n)
      if (s.fs[p]) {
        if (f.has('-p')) continue
        return err(`mkdir: cannot create directory '${n}': File exists`)
      }
      if (!isDir(s, parent(p)) && !f.has('-p')) return err(`mkdir: cannot create directory '${n}': No such file or directory`)
      mkdirp(s, p)
    }
    return ok()
  },

  touch: (s, a) => {
    const names = operands(a)
    if (!names.length) return err('touch: missing file operand')
    for (const n of names) {
      const p = abs(s, n)
      if (!isDir(s, parent(p))) return err(`touch: cannot touch '${n}': No such file or directory`)
      if (!s.fs[p]) s.fs[p] = { type: 'file', mode: '-rw-r--r--', content: '' }
    }
    return ok()
  },

  cat: (s, a, stdin) => {
    const names = operands(a)
    if (!names.length) return ok(stdin ?? '')
    const parts: string[] = []
    for (const n of names) {
      const p = abs(s, n)
      const node = s.fs[p]
      if (!node) return err(`cat: ${n}: No such file or directory`)
      if (node.type === 'dir') return err(`cat: ${n}: Is a directory`)
      parts.push(node.content.replace(/\n$/, ''))
    }
    return ok(parts.join('\n'))
  },

  rm: (s, a) => {
    const f = flags(a)
    const names = operands(a)
    if (!names.length) return err('rm: missing operand')
    for (const n of names) {
      const p = abs(s, n)
      if (p === '/' || p === HOME) return err(`rm: refusing to remove '${n}' (the simulator protects it)`)
      const node = s.fs[p]
      if (!node) {
        if (f.has('-f')) continue
        return err(`rm: cannot remove '${n}': No such file or directory`)
      }
      if (node.type === 'dir' && !f.has('-r') && !f.has('-R')) return err(`rm: cannot remove '${n}': Is a directory`)
      for (const k of Object.keys(s.fs)) if (k === p || k.startsWith(p + '/')) delete s.fs[k]
      if (s.cwd === p || s.cwd.startsWith(p + '/')) s.cwd = parent(p)
    }
    return ok()
  },

  cp: (s, a) => {
    const f = flags(a)
    const [src, dst] = operands(a)
    if (!src || !dst) return err('cp: missing file operand')
    const from = abs(s, src)
    let to = abs(s, dst)
    const node = s.fs[from]
    if (!node) return err(`cp: cannot stat '${src}': No such file or directory`)
    if (isDir(s, to)) to = normalize(`${to}/${base(from)}`)
    if (node.type === 'dir') {
      if (!f.has('-r') && !f.has('-R')) return err(`cp: -r not specified; omitting directory '${src}'`)
      for (const k of Object.keys(s.fs)) if (k === from || k.startsWith(from + '/')) s.fs[to + k.slice(from.length)] = { ...s.fs[k]! }
      return ok()
    }
    if (!isDir(s, parent(to))) return err(`cp: cannot create regular file '${dst}': No such file or directory`)
    s.fs[to] = { ...node }
    return ok()
  },

  mv: (s, a) => {
    const [src, dst] = operands(a)
    if (!src || !dst) return err('mv: missing file operand')
    const from = abs(s, src)
    let to = abs(s, dst)
    if (!s.fs[from]) return err(`mv: cannot stat '${src}': No such file or directory`)
    if (isDir(s, to)) to = normalize(`${to}/${base(from)}`)
    if (!isDir(s, parent(to))) return err(`mv: cannot move '${src}': No such file or directory`)
    for (const k of Object.keys(s.fs)) {
      if (k === from || k.startsWith(from + '/')) {
        s.fs[to + k.slice(from.length)] = s.fs[k]!
        delete s.fs[k]
      }
    }
    return ok()
  },

  chmod: (s, a) => {
    const [mode, file] = operands(a.filter((x) => x !== '-R'))
    if (!mode || !file) return err('chmod: missing operand')
    const p = abs(s, file)
    const node = s.fs[p]
    if (!node) return err(`chmod: cannot access '${file}': No such file or directory`)
    const prefix = node.type === 'dir' ? 'd' : '-'
    const toRwx = (n: number) => ['r', 'w', 'x'].map((c, i) => ((n >> (2 - i)) & 1 ? c : '-')).join('')
    if (/^[0-7]{3}$/.test(mode)) node.mode = prefix + mode.split('').map((d) => toRwx(Number(d))).join('')
    else if (/^[ua]?\+x$/.test(mode)) {
      const bits = node.mode.split('')
      for (const i of mode.startsWith('u') ? [3] : [3, 6, 9]) if (bits[i - 2] === 'r' || i === 3) bits[i] = 'x'
      node.mode = bits.join('')
    } else if (/^[ua]?-x$/.test(mode)) node.mode = node.mode[0] + node.mode.slice(1).replace(/x/g, '-')
    else return err(`chmod: invalid mode: '${mode}' (try 755, 644 or +x)`)
    return ok()
  },

  head: (s, a, stdin) => headTail(s, a, stdin, 'head'),
  tail: (s, a, stdin) => headTail(s, a, stdin, 'tail'),

  wc: (s, a, stdin) => {
    const f = flags(a)
    const file = operands(a)[0]
    const text = file ? readFile(s, abs(s, file)) : stdin
    if (text === null || text === undefined) return err(`wc: ${file}: No such file or directory`)
    const lines = text.length ? text.replace(/\n$/, '').split('\n').length : 0
    const words = text.split(/\s+/).filter(Boolean).length
    if (f.has('-l')) return ok(file ? `${lines} ${file}` : String(lines))
    if (f.has('-w')) return ok(String(words))
    return ok(`${lines} ${words} ${text.length}${file ? ' ' + file : ''}`)
  },

  sort: (_s, _a, stdin) => ok((stdin ?? '').split('\n').filter(Boolean).sort().join('\n')),

  grep: (s, a, stdin) => {
    const f = flags(a)
    const [pattern, file] = operands(a)
    if (!pattern) return err('usage: grep [-i] [-n] PATTERN [FILE]')
    const text = file ? readFile(s, abs(s, file)) : stdin
    if (text === null || text === undefined) return err(`grep: ${file}: No such file or directory`)
    const needle = f.has('-i') ? pattern.toLowerCase() : pattern
    const lines = text
      .split('\n')
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => (f.has('-i') ? l.toLowerCase() : l).includes(needle) !== f.has('-v'))
    if (!lines.length) return { output: '', error: true }
    return ok(lines.map(({ l, i }) => (f.has('-n') ? `${i + 1}:${l}` : l)).join('\n'))
  },

  find: (s, a) => {
    const start = abs(s, a[0] && !a[0].startsWith('-') ? a[0] : '.')
    const nameIdx = a.indexOf('-name')
    const pattern = nameIdx >= 0 ? a[nameIdx + 1] : undefined
    const re = pattern ? new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : null
    const rel = (k: string) => (a[0] && !a[0].startsWith('-') ? a[0] : '.') + k.slice(start.length)
    const hits = Object.keys(s.fs)
      .filter((k) => k === start || k.startsWith(start === '/' ? '/' : start + '/'))
      .filter((k) => !re || re.test(base(k)))
      .sort()
      .map(rel)
    return ok(hits.join('\n'))
  },

  systemctl: (_s, a) => {
    const [action, svc] = a
    if (!action || !svc) return err('usage: systemctl status|start|stop|restart|enable <service>')
    const name = svc.replace(/\.service$/, '')
    if (action === 'status')
      return ok(`● ${name}.service - ${name} (simulated)\n     Loaded: loaded (/lib/systemd/system/${name}.service; enabled)\n     Active: active (running) since Mon 2026-01-12 09:00:01 UTC; 30min ago\n   Main PID: 901 (${name})`)
    if (['start', 'stop', 'restart', 'enable', 'disable', 'reload'].includes(action)) return ok(`(simulated) ${action}ed ${name}.service`)
    return err(`systemctl: unknown action "${action}"`)
  },

  apt: (_s, a) => aptLike(a),
  'apt-get': (_s, a) => aptLike(a),

  ip: (_s, a) =>
    a[0] === 'a' || a[0] === 'addr'
      ? ok('1: lo: <LOOPBACK,UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500\n    inet 10.0.2.15/24 brd 10.0.2.255 scope global eth0')
      : a[0] === 'r' || a[0] === 'route'
        ? ok('default via 10.0.2.2 dev eth0\n10.0.2.0/24 dev eth0 proto kernel scope link src 10.0.2.15')
        : err('usage: ip a | ip route'),
  ping: (_s, a) => {
    const host = operands(a).find((x) => !/^\d+$/.test(x))
    if (!host) return err('ping: usage error: Destination address required')
    const ip = DNS[host] ?? (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : null)
    if (!ip) return err(`ping: ${host}: Name or service not known`)
    return ok(`PING ${host} (${ip}) 56(84) bytes of data.\n64 bytes from ${ip}: icmp_seq=1 ttl=56 time=12.4 ms\n64 bytes from ${ip}: icmp_seq=2 ttl=56 time=12.1 ms\n\n--- ${host} ping statistics ---\n2 packets transmitted, 2 received, 0% packet loss`)
  },
  nslookup: (_s, a) => dnsAnswer(a[0], 'nslookup'),
  dig: (_s, a) => dnsAnswer(operands(a)[0], 'dig'),
  curl: (_s, a) => {
    const f = flags(a)
    const url = operands(a)[0]
    if (!url) return err('curl: try "curl https://example.com"')
    const host = url.replace(/^https?:\/\//, '').split(/[/:]/)[0]!
    if (host === 'localhost' || host === '127.0.0.1') {
      return ok(f.has('-I') ? 'HTTP/1.1 200 OK\nServer: nginx/1.24.0\nContent-Type: text/html' : '<h1>Welcome to nginx!</h1> (simulated local web server)')
    }
    if (!DNS[host]) return err(`curl: (6) Could not resolve host: ${host}`)
    return ok(f.has('-I') ? `HTTP/2 200\ncontent-type: text/html; charset=UTF-8\nserver: simulated` : `<!doctype html><html><head><title>${host}</title></head><body>Simulated response from ${host}</body></html>`)
  },
  ss: () => ok('Netid State  Local Address:Port  Peer Address:Port\ntcp   LISTEN 0.0.0.0:22          0.0.0.0:*\ntcp   LISTEN 0.0.0.0:80          0.0.0.0:*\nudp   UNCONN 127.0.0.53:53       0.0.0.0:*'),
  netstat: () => COMMANDS.ss!({} as SimState, [], null),

  bash: (s, a) => runScript(s, a[0]),
  sh: (s, a) => runScript(s, a[0]),

  git: (s, a) => git(s, a),
  docker: (s, a) => docker(s, a),
}

const DNS: Record<string, string> = {
  'example.com': '93.184.215.14',
  'google.com': '142.250.183.14',
  'github.com': '140.82.121.4',
  'devops.academy': '203.0.113.10',
  localhost: '127.0.0.1',
}

function dnsAnswer(host: string | undefined, tool: string): RunResult {
  if (!host) return err(`${tool}: missing host name`)
  const ip = DNS[host]
  if (!ip) return err(`** server can't find ${host}: NXDOMAIN`)
  return tool === 'dig'
    ? ok(`;; ANSWER SECTION:\n${host}.\t\t300\tIN\tA\t${ip}\n\n;; Query time: 18 msec\n;; SERVER: 127.0.0.53#53`)
    : ok(`Server:\t\t127.0.0.53\nAddress:\t127.0.0.53#53\n\nNon-authoritative answer:\nName:\t${host}\nAddress: ${ip}`)
}

function aptLike(a: string[]): RunResult {
  const [action, ...pkgs] = a.filter((x) => x !== '-y')
  if (action === 'update') return ok('Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nReading package lists... Done (simulated)')
  if (action === 'install' && pkgs.length) return ok(`Reading package lists... Done\nThe following NEW packages will be installed:\n  ${pkgs.join(' ')}\nSetting up ${pkgs.join(', ')} ... (simulated)`)
  return err('usage: apt update | apt install <package>')
}

function headTail(s: SimState, a: string[], stdin: string | null, which: 'head' | 'tail'): RunResult {
  const nIdx = a.indexOf('-n')
  const n = nIdx >= 0 ? Number(a[nIdx + 1]) || 10 : 10
  const file = a.filter((x, i) => !x.startsWith('-') && !(nIdx >= 0 && i === nIdx + 1))[0]
  const text = file ? readFile(s, abs(s, file)) : stdin
  if (text === null || text === undefined) return err(`${which}: cannot open '${file}' for reading: No such file or directory`)
  const lines = text.replace(/\n$/, '').split('\n')
  return ok((which === 'head' ? lines.slice(0, n) : lines.slice(-n)).join('\n'))
}

function runScript(s: SimState, file: string | undefined): RunResult {
  if (!file) return err('bash: missing script name')
  const content = readFile(s, abs(s, file))
  if (content === null) return err(`bash: ${file}: No such file or directory`)
  const outputs: string[] = []
  for (const raw of content.split('\n')) {
    const lineText = raw.trim()
    if (!lineText || lineText.startsWith('#')) continue
    const r = run(s, lineText)
    s.history.pop() // script lines are not typed history
    if (r.output) outputs.push(r.output)
    if (r.error) break
  }
  return ok(outputs.join('\n'))
}

// ───────────────────────────── Git ─────────────────────────────

function repoRoot(s: SimState): string | null {
  let p = s.cwd
  for (;;) {
    if (s.repos[p]) return p
    if (p === '/') return null
    p = parent(p)
  }
}

function workingTree(s: SimState, root: string): Record<string, string> {
  const tree: Record<string, string> = {}
  for (const [k, n] of Object.entries(s.fs)) {
    if (n.type === 'file' && k.startsWith(root + '/') && !k.slice(root.length).startsWith('/.git')) tree[k.slice(root.length + 1)] = n.content
  }
  return tree
}

function headSnapshot(repo: GitRepo): Record<string, string> {
  const id = repo.branches[repo.branch]
  return id ? { ...repo.commits[id]!.snapshot } : {}
}

function indexSnapshot(repo: GitRepo): Record<string, string> {
  const snap = headSnapshot(repo)
  for (const [p, c] of Object.entries(repo.staged)) {
    if (c === null) delete snap[p]
    else snap[p] = c
  }
  return snap
}

function git(s: SimState, a: string[]): RunResult {
  const [sub, ...rest] = a
  if (!sub || sub === '--help' || sub === 'help') return ok('usage: git init | status | add <path> | commit -m "msg" | log | branch | checkout | switch | merge | config | remote | push | diff')
  if (sub === '--version' || sub === 'version') return ok('git version 2.43.0')
  if (sub === 'init') {
    const target = rest[0] ? abs(s, rest[0]) : s.cwd
    mkdirp(s, target)
    const existed = Boolean(s.repos[target])
    if (!existed) s.repos[target] = newRepo()
    mkdirp(s, `${target}/.git`)
    return ok(`${existed ? 'Reinitialized existing' : 'Initialized empty'} Git repository in ${target}/.git/`)
  }
  if (sub === 'config') {
    const root = repoRoot(s)
    const ops = rest.filter((x) => x !== '--global')
    if (ops.length >= 2) {
      if (root) s.repos[root]!.config[ops[0]!] = ops.slice(1).join(' ')
      s.env[`GIT_${ops[0]!.replace('.', '_').toUpperCase()}`] = ops.slice(1).join(' ')
      return ok()
    }
    if (ops.length === 1) return ok(s.env[`GIT_${ops[0]!.replace('.', '_').toUpperCase()}`] ?? '')
    return err('usage: git config [--global] user.name "Your Name"')
  }
  const root = repoRoot(s)
  if (!root) return err('fatal: not a git repository (or any of the parent directories): .git')
  const repo = s.repos[root]!

  switch (sub) {
    case 'status': {
      const head = headSnapshot(repo)
      const index = indexSnapshot(repo)
      const tree = workingTree(s, root)
      const staged = Object.keys(repo.staged).sort()
      const modified = Object.keys(tree).filter((p) => p in index && index[p] !== tree[p])
      const deleted = Object.keys(index).filter((p) => !(p in tree))
      const untracked = Object.keys(tree).filter((p) => !(p in index)).sort()
      const lines = [`On branch ${repo.branch}`]
      if (!repo.branches[repo.branch]) lines.push('', 'No commits yet')
      if (staged.length) lines.push('', 'Changes to be committed:', ...staged.map((p) => `\t${repo.staged[p] === null ? 'deleted:' : p in head ? 'modified:' : 'new file:'}   ${p}`))
      if (modified.length || deleted.length)
        lines.push('', 'Changes not staged for commit:', ...modified.map((p) => `\tmodified:   ${p}`), ...deleted.map((p) => `\tdeleted:    ${p}`))
      if (untracked.length) lines.push('', 'Untracked files:', '  (use "git add <file>..." to include in what will be committed)', ...untracked.map((p) => `\t${p}`))
      if (!staged.length && !modified.length && !deleted.length && !untracked.length) lines.push('nothing to commit, working tree clean')
      return ok(lines.join('\n'))
    }
    case 'add': {
      const targets = operands(rest)
      if (!targets.length && !flags(rest).has('-A')) return err('Nothing specified, nothing added.\nhint: Maybe you wanted to say "git add ."?')
      const tree = workingTree(s, root)
      const index = indexSnapshot(repo)
      const all = flags(rest).has('-A') || targets.includes('.') || targets.includes('-A')
      const selected = new Set<string>()
      for (const t of all ? ['.'] : targets) {
        const p = abs(s, t)
        const rel = p === root ? '' : p.slice(root.length + 1)
        const matches = [...Object.keys(tree), ...Object.keys(index)].filter((f) => !rel || f === rel || f.startsWith(rel + '/'))
        if (!matches.length) return err(`fatal: pathspec '${t}' did not match any files`)
        matches.forEach((m) => selected.add(m))
      }
      for (const f of selected) {
        if (f in tree) {
          if (index[f] !== tree[f]) repo.staged[f] = tree[f]!
        } else if (f in index) repo.staged[f] = null
      }
      return ok()
    }
    case 'commit': {
      const mIdx = rest.findIndex((x) => x === '-m' || x === '-am')
      if (rest[mIdx] === '-am') {
        const tree = workingTree(s, root)
        const index = indexSnapshot(repo)
        for (const f of Object.keys(index)) if (f in tree && tree[f] !== index[f]) repo.staged[f] = tree[f]!
      }
      const message = mIdx >= 0 ? rest[mIdx + 1] : undefined
      if (!message) return err('error: switch `m` requires a value\n(simulator: use git commit -m "your message")')
      if (!Object.keys(repo.staged).length) return err(`On branch ${repo.branch}\nnothing to commit (use "git add" to stage changes)`)
      const snapshot = indexSnapshot(repo)
      const id = nextId(s, 7)
      const parentId = repo.branches[repo.branch] ?? null
      repo.commits[id] = { id, message, parent: parentId, snapshot }
      const n = Object.keys(repo.staged).length
      repo.branches[repo.branch] = id
      repo.staged = {}
      return ok(`[${repo.branch}${parentId ? '' : ' (root-commit)'} ${id}] ${message}\n ${n} file${n === 1 ? '' : 's'} changed`)
    }
    case 'log': {
      let id = repo.branches[repo.branch]
      if (!id) return err(`fatal: your current branch '${repo.branch}' does not have any commits yet`)
      const one = rest.includes('--oneline')
      const out: string[] = []
      while (id) {
        const c: GitCommit = repo.commits[id]!
        out.push(one ? `${c.id} ${c.message}` : `commit ${c.id}${out.length === 0 ? ` (HEAD -> ${repo.branch})` : ''}\nAuthor: ${s.env.GIT_USER_NAME ?? 'Student'} <${s.env.GIT_USER_EMAIL ?? 'student@devops.academy'}>\n\n    ${c.message}\n`)
        id = c.parent
      }
      return ok(out.join('\n'))
    }
    case 'branch': {
      const f = flags(rest)
      const names = operands(rest)
      if (f.has('-d') || f.has('-D')) {
        const b = names[0]
        if (!b || !(b in repo.branches)) return err(`error: branch '${b}' not found.`)
        if (b === repo.branch) return err(`error: Cannot delete branch '${b}' checked out`)
        delete repo.branches[b]
        return ok(`Deleted branch ${b}.`)
      }
      if (!names.length) return ok(Object.keys(repo.branches).sort().map((b) => (b === repo.branch ? `* ${b}` : `  ${b}`)).join('\n'))
      const b = names[0]!
      if (b in repo.branches) return err(`fatal: a branch named '${b}' already exists`)
      if (!repo.branches[repo.branch]) return err(`fatal: not a valid object name: '${repo.branch}' (make a first commit before creating branches)`)
      repo.branches[b] = repo.branches[repo.branch] ?? null
      return ok()
    }
    case 'checkout':
    case 'switch': {
      const create = rest.includes('-b') || rest.includes('-c')
      const b = operands(rest)[0]
      if (!b) return err(`usage: git ${sub} ${sub === 'switch' ? '[-c]' : '[-b]'} <branch>`)
      if (create) {
        if (b in repo.branches) return err(`fatal: a branch named '${b}' already exists`)
        repo.branches[b] = repo.branches[repo.branch] ?? null
      } else if (!(b in repo.branches)) return err(`error: pathspec '${b}' did not match any file(s) known to git`)
      if (Object.keys(repo.staged).length) return err('error: Your local changes would be overwritten by checkout.\nPlease commit your changes or stash them before you switch branches.')
      checkoutSnapshot(s, root, repo, b)
      return ok(`Switched to ${create ? 'a new ' : ''}branch '${b}'`)
    }
    case 'merge': {
      const b = operands(rest)[0]
      if (!b || !(b in repo.branches)) return err(`merge: ${b ?? ''} - not something we can merge`)
      const theirs = repo.branches[b]
      const ours = repo.branches[repo.branch]
      if (!theirs || theirs === ours) return ok('Already up to date.')
      // Fast-forward when our tip is an ancestor of theirs.
      let cur: string | null = theirs
      while (cur && cur !== ours) cur = repo.commits[cur]!.parent
      if (cur === ours) {
        repo.branches[repo.branch] = theirs
        checkoutSnapshot(s, root, repo, repo.branch)
        return ok(`Updating ${ours ?? '0000000'}..${theirs}\nFast-forward`)
      }
      const merged = { ...repo.commits[ours!]!.snapshot, ...repo.commits[theirs]!.snapshot }
      const id = nextId(s, 7)
      repo.commits[id] = { id, message: `Merge branch '${b}' into ${repo.branch}`, parent: ours ?? null, snapshot: merged }
      repo.branches[repo.branch] = id
      checkoutSnapshot(s, root, repo, repo.branch)
      return ok(`Merge made by the 'ort' strategy.`)
    }
    case 'diff': {
      const index = indexSnapshot(repo)
      const tree = workingTree(s, root)
      const changed = Object.keys(tree).filter((p) => p in index && index[p] !== tree[p])
      if (!changed.length) return ok('')
      return ok(changed.map((p) => `diff --git a/${p} b/${p}\n--- a/${p}\n+++ b/${p}\n-${(index[p] ?? '').trim()}\n+${(tree[p] ?? '').trim()}`).join('\n'))
    }
    case 'remote': {
      if (rest[0] === 'add' && rest[1] && rest[2]) {
        repo.remotes[rest[1]] = rest[2]
        return ok()
      }
      if (rest[0] === '-v' || !rest.length) return ok(Object.entries(repo.remotes).map(([n, u]) => `${n}\t${u} (fetch)\n${n}\t${u} (push)`).join('\n'))
      return err('usage: git remote add <name> <url> | git remote -v')
    }
    case 'push': {
      const remote = operands(rest)[0] ?? 'origin'
      if (!repo.remotes[remote]) return err(`fatal: '${remote}' does not appear to be a git repository`)
      return ok(`(simulated) Pushed ${repo.branch} to ${repo.remotes[remote]}\nNo network is used in the playground.`)
    }
    case 'restore':
    case 'reset': {
      const target = operands(rest).filter((x) => x !== 'HEAD')[0]
      if (rest.includes('--staged') || sub === 'reset') {
        if (target) delete repo.staged[target]
        else repo.staged = {}
        return ok()
      }
      return err('simulator supports: git restore --staged <file>, git reset')
    }
    default:
      return err(`git: '${sub}' is not supported in the simulator. Try "git help".`)
  }
}

function checkoutSnapshot(s: SimState, root: string, repo: GitRepo, branch: string) {
  const current = headSnapshot(repo)
  repo.branch = branch
  const target = headSnapshot(repo)
  for (const p of Object.keys(current)) if (!(p in target)) delete s.fs[`${root}/${p}`]
  for (const [p, c] of Object.entries(target)) {
    const full = `${root}/${p}`
    mkdirp(s, parent(full))
    s.fs[full] = { type: 'file', mode: s.fs[full]?.mode ?? '-rw-r--r--', content: c }
  }
}

// ───────────────────────────── Docker ─────────────────────────────

const KNOWN_IMAGES: Record<string, string> = {
  nginx: '188MB',
  alpine: '7.8MB',
  ubuntu: '78MB',
  node: '1.1GB',
  python: '1.0GB',
  redis: '117MB',
  postgres: '438MB',
  'hello-world': '13kB',
  busybox: '4.3MB',
  httpd: '148MB',
  mysql: '586MB',
}

function parseImage(ref: string): { repository: string; tag: string } {
  const [repository, tag] = ref.split(':')
  return { repository: repository!, tag: tag ?? 'latest' }
}
function findImage(s: SimState, ref: string) {
  const { repository, tag } = parseImage(ref)
  return s.images.find((i) => i.repository === repository && i.tag === tag)
}
function addImage(s: SimState, ref: string, size?: string) {
  const { repository, tag } = parseImage(ref)
  if (findImage(s, ref)) return findImage(s, ref)!
  const img = { repository, tag, id: nextId(s, 12), size: size ?? KNOWN_IMAGES[repository] ?? '120MB' }
  s.images.push(img)
  return img
}
function findContainer(s: SimState, ref: string) {
  return s.containers.find((c) => c.name === ref || c.id.startsWith(ref))
}

function docker(s: SimState, a: string[]): RunResult {
  const [sub, ...rest] = a
  if (!sub || sub === '--help') return ok('usage: docker images | ps [-a] | pull | build -t name . | run [-d] [--name n] [-p 8080:80] image | stop | start | rm | rmi | logs | exec | compose')
  switch (sub) {
    case '--version':
    case 'version':
      return ok('Docker version 27.3.1, build ce12230 (simulated)')
    case 'images':
    case 'image': {
      if (sub === 'image' && rest[0] !== 'ls') return err('simulator supports: docker image ls')
      const rows = s.images.map((i) => `${i.repository.padEnd(18)} ${i.tag.padEnd(10)} ${i.id.padEnd(14)} 2 days ago     ${i.size}`)
      return ok(['REPOSITORY         TAG        IMAGE ID       CREATED        SIZE', ...rows].join('\n'))
    }
    case 'pull': {
      const ref = rest[0]
      if (!ref) return err('"docker pull" requires exactly 1 argument.')
      const { repository, tag } = parseImage(ref)
      if (!KNOWN_IMAGES[repository]) return err(`Error response from daemon: pull access denied for ${repository} (the simulator knows: ${Object.keys(KNOWN_IMAGES).join(', ')})`)
      addImage(s, ref)
      return ok(`${tag}: Pulling from library/${repository}\nDigest: sha256:${nextId(s, 16)}\nStatus: Downloaded newer image for ${repository}:${tag}`)
    }
    case 'build': {
      const tIdx = rest.findIndex((x) => x === '-t' || x === '--tag')
      const tag = tIdx >= 0 ? rest[tIdx + 1] : undefined
      const ctx = rest.filter((x, i) => !x.startsWith('-') && !(tIdx >= 0 && i === tIdx + 1))[0] ?? '.'
      const fIdx = rest.indexOf('-f')
      const dockerfile = abs(s, fIdx >= 0 ? rest[fIdx + 1]! : `${ctx}/Dockerfile`)
      const content = readFile(s, dockerfile)
      if (content === null) return err(`ERROR: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory`)
      const steps = content.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
      const from = steps.find((l) => /^FROM\s+/i.test(l))
      if (!from) return err('ERROR: failed to solve: dockerfile parse error: no FROM instruction')
      const baseImage = from.split(/\s+/)[1]!
      const valid = /^(FROM|RUN|COPY|ADD|WORKDIR|ENV|EXPOSE|CMD|ENTRYPOINT|ARG|USER|LABEL|VOLUME|HEALTHCHECK)\b/i
      const bad = steps.find((l) => !valid.test(l))
      if (bad) return err(`ERROR: failed to solve: dockerfile parse error: unknown instruction: ${bad.split(/\s+/)[0]}`)
      addImage(s, baseImage)
      const name = tag ?? `<none>`
      if (tag) addImage(s, tag, '145MB')
      const lines = steps.map((l, i) => ` => [${i + 1}/${steps.length}] ${l}`)
      return ok([`[+] Building 3.2s (${steps.length}/${steps.length}) FINISHED (simulated)`, ...lines, ` => exporting to image`, ` => naming to docker.io/library/${name}`].join('\n'))
    }
    case 'run': {
      const detached = rest.some((x) => /^-[a-z]*d[a-z]*$/.test(x))
      const nameIdx = rest.indexOf('--name')
      const name = nameIdx >= 0 ? rest[nameIdx + 1]! : `${['eager', 'brave', 'calm', 'quirky'][s.counter % 4]}_${['turing', 'hopper', 'lovelace', 'torvalds'][s.counter % 4]}`
      const ports: string[] = []
      rest.forEach((x, i) => (x === '-p' || x === '--publish') && rest[i + 1] && ports.push(rest[i + 1]!))
      const skip = new Set<number>()
      rest.forEach((x, i) => {
        if (['--name', '-p', '--publish', '-e', '--env', '-v', '--volume', '--network'].includes(x)) skip.add(i + 1)
      })
      const positional = rest.filter((x, i) => !x.startsWith('-') && !skip.has(i))
      const imageRef = positional[0]
      if (!imageRef) return err('"docker run" requires at least 1 argument.')
      if (findContainer(s, name)) return err(`docker: Error response from daemon: Conflict. The container name "/${name}" is already in use.`)
      let pre = ''
      if (!findImage(s, imageRef)) {
        const { repository } = parseImage(imageRef)
        if (!KNOWN_IMAGES[repository]) return err(`Unable to find image '${imageRef}' locally\ndocker: Error response from daemon: pull access denied for ${repository}.`)
        addImage(s, imageRef)
        pre = `Unable to find image '${imageRef}' locally\n${parseImage(imageRef).tag}: Pulling from library/${repository}\nStatus: Downloaded newer image for ${imageRef}\n`
      }
      const id = nextId(s, 12)
      const { repository } = parseImage(imageRef)
      const longRunning = ['nginx', 'redis', 'postgres', 'httpd', 'mysql'].includes(repository) || Boolean(findImage(s, imageRef) && !KNOWN_IMAGES[repository])
      s.containers.push({
        id,
        name,
        image: imageRef,
        status: detached && longRunning ? 'running' : 'exited',
        ports: ports.map((p) => `0.0.0.0:${p.split(':')[0]}->${p.split(':')[1] ?? p}/tcp`).join(', '),
        command: positional.slice(1).join(' ') || '(default)',
      })
      if (detached) return ok(pre + id)
      if (repository === 'hello-world') return ok(pre + 'Hello from Docker!\nThis message shows that your installation appears to be working correctly. (simulated)')
      if (positional.length > 1) return ok(pre + `(simulated) ran "${positional.slice(1).join(' ')}" inside ${imageRef}`)
      return ok(pre + `(simulated) container ${name} started in the foreground and exited. Use -d to keep long-running services up.`)
    }
    case 'ps': {
      const all = rest.includes('-a') || rest.includes('--all')
      const rows = s.containers
        .filter((c) => all || c.status === 'running')
        .map((c) => `${c.id.slice(0, 12)}   ${c.image.padEnd(14)} ${c.status === 'running' ? 'Up 5 seconds    ' : 'Exited (0) 2s ago'}  ${c.ports.padEnd(22)} ${c.name}`)
      return ok(['CONTAINER ID   IMAGE          STATUS             PORTS                  NAMES', ...rows].join('\n'))
    }
    case 'stop':
    case 'start':
    case 'restart': {
      if (!rest.length) return err(`"docker ${sub}" requires at least 1 argument.`)
      for (const ref of rest) {
        const c = findContainer(s, ref)
        if (!c) return err(`Error response from daemon: No such container: ${ref}`)
        c.status = sub === 'stop' ? 'exited' : 'running'
      }
      return ok(rest.join('\n'))
    }
    case 'rm': {
      const force = rest.includes('-f')
      const refs = operands(rest)
      if (!refs.length) return err('"docker rm" requires at least 1 argument.')
      for (const ref of refs) {
        const c = findContainer(s, ref)
        if (!c) return err(`Error response from daemon: No such container: ${ref}`)
        if (c.status === 'running' && !force) return err(`Error response from daemon: You cannot remove a running container ${c.id.slice(0, 12)}. Stop the container before attempting removal or force remove`)
        s.containers = s.containers.filter((x) => x !== c)
      }
      return ok(refs.join('\n'))
    }
    case 'rmi': {
      const ref = rest[0]
      if (!ref) return err('"docker rmi" requires at least 1 argument.')
      const img = findImage(s, ref)
      if (!img) return err(`Error response from daemon: No such image: ${ref}`)
      const used = s.containers.find((c) => c.image === ref || c.image === img.repository)
      if (used) return err(`Error response from daemon: conflict: unable to remove repository reference "${ref}" (must force) - container ${used.id.slice(0, 12)} is using its referenced image`)
      s.images = s.images.filter((i) => i !== img)
      return ok(`Untagged: ${img.repository}:${img.tag}\nDeleted: sha256:${img.id}`)
    }
    case 'logs': {
      const c = rest[0] ? findContainer(s, rest[rest.length - 1]!) : undefined
      if (!c) return err(`Error response from daemon: No such container: ${rest[0] ?? ''}`)
      const repo = parseImage(c.image).repository
      return ok(repo === 'nginx' ? '/docker-entrypoint.sh: Configuration complete; ready for start up\n2026/01/12 09:30:00 [notice] 1#1: start worker processes' : `(simulated) logs for ${c.name}`)
    }
    case 'exec': {
      const ref = rest.find((x) => !x.startsWith('-'))
      const c = ref ? findContainer(s, ref) : undefined
      if (!c) return err(`Error response from daemon: No such container: ${ref ?? ''}`)
      if (c.status !== 'running') return err(`Error response from daemon: Container ${c.id.slice(0, 12)} is not running`)
      return ok(`(simulated) executed "${rest.slice(rest.indexOf(ref!) + 1).join(' ')}" inside ${c.name}`)
    }
    case 'compose': {
      const action = rest[0]
      const file = readFile(s, abs(s, 'docker-compose.yml')) ?? readFile(s, abs(s, 'compose.yaml'))
      if (!file) return err('no configuration file provided: not found (create docker-compose.yml first)')
      const services = [...file.matchAll(/^ {2}([a-zA-Z0-9_-]+):\s*$/gm)].map((m) => m[1]!)
      const images = [...file.matchAll(/^\s+image:\s*([^\s#]+)/gm)].map((m) => m[1]!)
      if (!services.length) return err('services must be a mapping (check your indentation)')
      const project = base(s.cwd)
      if (action === 'up') {
        services.forEach((svc, i) => {
          const name = `${project}-${svc}-1`
          const img = images[i] ?? `${project}-${svc}`
          addImage(s, img)
          const c = findContainer(s, name)
          if (c) c.status = 'running'
          else s.containers.push({ id: nextId(s, 12), name, image: img, status: 'running', ports: '', command: '(compose)' })
        })
        return ok(`[+] Running ${services.length}/${services.length} (simulated)\n${services.map((svc) => ` ✔ Container ${project}-${svc}-1  Started`).join('\n')}`)
      }
      if (action === 'down') {
        s.containers = s.containers.filter((c) => !services.some((svc) => c.name === `${project}-${svc}-1`))
        return ok(`[+] Running ${services.length}/${services.length}\n${services.map((svc) => ` ✔ Container ${project}-${svc}-1  Removed`).join('\n')}`)
      }
      if (action === 'ps') return docker(s, ['ps'])
      return err('simulator supports: docker compose up [-d] | down | ps')
    }
    default:
      return err(`docker: '${sub}' is not supported in the simulator. Try "docker --help".`)
  }
}


function execLocal(s: SimState, word: string): RunResult {
  const node = s.fs[abs(s, word)]
  if (!node) return err(`bash: ${word}: No such file or directory`)
  if (node.type !== 'file' || !node.mode.includes('x')) return err(`bash: ${word}: Permission denied (hint: chmod +x ${word.slice(2)})`)
  return runScript(s, word)
}
