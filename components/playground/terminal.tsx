'use client'
import { useEffect, useRef, useState } from 'react'
import { createState, run, type SimState } from '@/lib/playground/simulator'
import type { InitialState } from '@/lib/validation/content'

type Line = { kind: 'in' | 'out' | 'err' | 'sys'; text: string; prompt?: string }

const promptOf = (s: SimState) => `${s.user}@${s.host}:${s.cwd === s.env.HOME ? '~' : s.cwd.startsWith(s.env.HOME + '/') ? '~' + s.cwd.slice(s.env.HOME!.length) : s.cwd}$`

export function Terminal({ initial, onCommandsChange, resetKey }: { initial?: InitialState; onCommandsChange: (cmds: string[]) => void; resetKey: number }) {
  const stateRef = useRef<SimState>(createState(initial))
  const [prompt, setPrompt] = useState(() => promptOf(createState(initial)))
  const [lines, setLines] = useState<Line[]>([{ kind: 'sys', text: 'DevOps Academy simulated terminal — commands are interpreted in your browser, nothing runs on a real machine. Type "help".' }])
  const [value, setValue] = useState('')
  const [hIndex, setHIndex] = useState<number | null>(null)
  const [commands, setCommands] = useState<string[]>([])
  const scroller = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    stateRef.current = createState(initial)
    setPrompt(promptOf(stateRef.current))
    setLines([{ kind: 'sys', text: 'Environment reset.' }])
    setCommands([])
    onCommandsChange([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [lines])

  const submit = () => {
    const s = stateRef.current
    const cmd = value
    setValue('')
    setHIndex(null)
    if (!cmd.trim()) {
      setLines((l) => [...l, { kind: 'in' as const, text: '', prompt }])
      return
    }
    const r = run(s, cmd)
    setPrompt(promptOf(s))
    const next = [...commands, cmd].slice(-300)
    setCommands(next)
    onCommandsChange(next)
    if (r.clear) return setLines([])
    setLines((l): Line[] => [...l, { kind: 'in' as const, text: cmd, prompt }, ...(r.output ? [{ kind: r.error ? ('err' as const) : ('out' as const), text: r.output }] : [])].slice(-400))
  }

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') submit()
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      if (!commands.length) return
      const i = hIndex === null ? (e.key === 'ArrowUp' ? commands.length - 1 : null) : e.key === 'ArrowUp' ? Math.max(0, hIndex - 1) : hIndex + 1
      if (i === null || i >= commands.length) {
        setHIndex(null)
        setValue('')
      } else {
        setHIndex(i)
        setValue(commands[i]!)
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault()
      setLines([])
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-[#0a0d12] font-mono text-[13px] text-[#d6dde5]" onClick={() => inputRef.current?.focus()}>
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
        <span className="size-2.5 rounded-full bg-[#f2686a]/70" />
        <span className="size-2.5 rounded-full bg-[#f2b45a]/70" />
        <span className="size-2.5 rounded-full bg-[#4cc38a]/70" />
        <span className="ml-2 text-xs text-[#64717f]">bash — simulated</span>
      </div>
      <div ref={scroller} className="h-[420px] overflow-y-auto p-3 leading-relaxed" role="log" aria-live="polite">
        {lines.map((l, i) => (
          <div key={i} className="break-words whitespace-pre-wrap">
            {l.kind === 'in' ? (
              <>
                <span className="text-[#4cc38a]">{l.prompt}</span> {l.text}
              </>
            ) : (
              <span className={l.kind === 'err' ? 'text-[#f2686a]' : l.kind === 'sys' ? 'text-[#64717f]' : ''}>{l.text}</span>
            )}
          </div>
        ))}
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[#4cc38a]">{prompt}</span>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            className="min-w-0 flex-1 bg-transparent caret-[#6ea8fe] outline-none"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            maxLength={500}
            aria-label="Terminal input"
            autoFocus
          />
        </div>
      </div>
    </div>
  )
}
