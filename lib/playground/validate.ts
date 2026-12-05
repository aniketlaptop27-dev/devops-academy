/**
 * Exercise validation. Runs on the server: the submitted command history is replayed
 * through the simulator from the exercise's initial state, then each rule is checked
 * against the resulting simulated state. The client's own copy of the state is never trusted.
 */
import { parse as parseYaml, parseDocument } from 'yaml'
import { abs, createState, run, type SimState } from './simulator'
import type { ValidationRule } from '@/lib/validation/content'

export interface RuleResult {
  rule: ValidationRule
  passed: boolean
  message: string
}

export const MAX_COMMANDS = 300

export function replay(initial: Parameters<typeof createState>[0], commands: string[]): SimState {
  const s = createState(initial)
  for (const c of commands.slice(0, MAX_COMMANDS)) run(s, c)
  return s
}

function repoAt(s: SimState, path?: string) {
  return s.repos[abs(s, path ?? '.')] ?? Object.values(s.repos)[0]
}

function getPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj
  for (const key of path.split('.')) {
    if (cur === null || cur === undefined) return undefined
    if (Array.isArray(cur)) cur = cur[Number(key)]
    else if (typeof cur === 'object') cur = (cur as Record<string, unknown>)[key]
    else return undefined
  }
  return cur
}

export function checkRule(s: SimState, rule: ValidationRule, editorText?: string): RuleResult {
  const done = (passed: boolean, message: string): RuleResult => ({ rule, passed, message })
  const file = (p: string) => {
    const n = s.fs[abs(s, p)]
    return n?.type === 'file' ? n.content : null
  }
  switch (rule.type) {
    case 'dirExists':
      return done(s.fs[abs(s, rule.path)]?.type === 'dir', `Directory ${rule.path} exists`)
    case 'fileExists':
      return done(s.fs[abs(s, rule.path)]?.type === 'file', `File ${rule.path} exists`)
    case 'pathMissing':
      return done(!s.fs[abs(s, rule.path)], `${rule.path} has been removed`)
    case 'fileContains': {
      const c = file(rule.path)
      return done(c !== null && c.includes(rule.text), `${rule.path} contains "${rule.text}"`)
    }
    case 'cwdIs':
      return done(s.cwd === abs(createState(), rule.path), `Current directory is ${rule.path}`)
    case 'commandUsed': {
      const re = new RegExp(rule.pattern)
      return done(s.history.some((h) => re.test(h)), rule.label ?? `Used a command matching ${rule.pattern}`)
    }
    case 'outputContains':
      return done(s.outputs.some((o) => o.includes(rule.text)), `Output included "${rule.text}"`)
    case 'gitInitialized':
      return done(Boolean(s.repos[abs(s, rule.path ?? '.')] ?? (rule.path ? undefined : Object.keys(s.repos).length ? true : undefined)), `Git repository initialised${rule.path ? ` in ${rule.path}` : ''}`)
    case 'gitCommitCount': {
      const repo = repoAt(s, rule.path)
      return done(Boolean(repo) && Object.keys(repo!.commits).length >= rule.min, `At least ${rule.min} commit${rule.min === 1 ? '' : 's'}`)
    }
    case 'gitBranchExists': {
      const repo = repoAt(s, rule.path)
      return done(Boolean(repo && rule.branch in repo.branches), `Branch ${rule.branch} exists`)
    }
    case 'gitCurrentBranch': {
      const repo = repoAt(s, rule.path)
      return done(repo?.branch === rule.branch, `Currently on branch ${rule.branch}`)
    }
    case 'gitClean': {
      const repo = repoAt(s, rule.path)
      if (!repo) return done(false, 'Working tree is clean')
      const root = Object.entries(s.repos).find(([, r]) => r === repo)![0]
      const head = repo.branches[repo.branch] ? repo.commits[repo.branches[repo.branch]!]!.snapshot : {}
      const tree: Record<string, string> = {}
      for (const [k, n] of Object.entries(s.fs)) if (n.type === 'file' && k.startsWith(root + '/') && !k.includes('/.git/')) tree[k.slice(root.length + 1)] = n.content
      const clean = !Object.keys(repo.staged).length && Object.keys(tree).length === Object.keys(head).length && Object.entries(tree).every(([k, v]) => head[k] === v)
      return done(clean, 'Working tree is clean (everything committed)')
    }
    case 'dockerImageExists': {
      const [repository, tag = 'latest'] = rule.image.split(':')
      return done(s.images.some((i) => i.repository === repository && i.tag === tag), `Image ${rule.image} exists`)
    }
    case 'dockerContainerRunning':
      return done(s.containers.some((c) => (c.name === rule.name || (rule.image && c.image.startsWith(rule.image))) && c.status === 'running'), `Container ${rule.name ?? rule.image} is running`)
    case 'dockerContainerMissing':
      return done(!s.containers.some((c) => c.name === rule.name), `Container ${rule.name} has been removed`)
    case 'yamlValid': {
      const text = rule.path ? file(rule.path) : (editorText ?? '')
      if (text === null) return done(false, `${rule.path} exists and is valid YAML`)
      const doc = parseDocument(text)
      return done(doc.errors.length === 0 && text.trim().length > 0, doc.errors[0] ? `YAML error: ${doc.errors[0].message.split('\n')[0]}` : 'YAML is valid')
    }
    case 'yamlPathEquals':
    case 'yamlPathExists': {
      const text = rule.file ? file(rule.file) : (editorText ?? '')
      let value: unknown
      try {
        value = getPath(parseYaml(text ?? ''), rule.path)
      } catch {
        return done(false, `${rule.path} could not be read (YAML is invalid)`)
      }
      if (rule.type === 'yamlPathExists') return done(value !== undefined && value !== null, `${rule.path} is set`)
      return done(String(value) === String(rule.value), `${rule.path} is ${JSON.stringify(rule.value)}`)
    }
    case 'textMatches': {
      const re = new RegExp(rule.pattern, rule.flags ?? 'm')
      return done(re.test(editorText ?? ''), rule.label ?? `Contains ${rule.pattern}`)
    }
  }
}

export function validate(initial: Parameters<typeof createState>[0], commands: string[], rules: ValidationRule[], editorText?: string) {
  const state = replay(initial, commands)
  const results = rules.map((r) => checkRule(state, r, editorText))
  return { passed: results.every((r) => r.passed), results }
}
