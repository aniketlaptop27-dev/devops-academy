'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Square } from 'lucide-react'
import { Button, Textarea } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { cn } from '@/lib/utils'

type Msg = { role: 'USER' | 'ASSISTANT'; content: string }
const ACTIONS = [
  ['explain', 'Explain a concept'],
  ['debug', 'Debug an error'],
  ['review', 'Review my code/config'],
  ['commands', 'Explain commands'],
  ['architecture', 'Explain architecture'],
  ['interview', 'Interview me'],
  ['quiz', 'Quiz me'],
  ['career', 'Career advice'],
] as const

export function MentorChat(props: { conversationId?: string; initial: Msg[]; lesson?: { id: string; title: string } | null; mode: 'BEGINNER' | 'PROFESSIONAL'; configured: boolean; remaining: number; initialAction?: string }) {
  const [messages, setMessages] = useState<Msg[]>(props.initial)
  const [input, setInput] = useState('')
  const [mode, setMode] = useState(props.mode)
  const [action, setAction] = useState<string | undefined>(props.initialAction)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [remaining, setRemaining] = useState(props.remaining)
  const conv = useRef(props.conversationId)
  const abort = useRef<AbortController | null>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const router = useRouter()

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  async function send() {
    const text = input.trim()
    if (!text || busy) return
    setError(null)
    setBusy(true)
    setInput('')
    setMessages((m) => [...m, { role: 'USER', content: text }, { role: 'ASSISTANT', content: '' }])
    abort.current = new AbortController()
    try {
      const res = await fetch('/api/mentor', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ conversationId: conv.current, message: text, mode, lessonId: props.lesson?.id, action }),
        signal: abort.current.signal,
      })
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({ error: 'Request failed.' }))
        setMessages((m) => m.slice(0, -2))
        setInput(text)
        setError(j.error)
        return
      }
      const isNew = !conv.current
      conv.current = res.headers.get('x-conversation-id') ?? conv.current
      setRemaining(Number(res.headers.get('x-ai-remaining') ?? remaining))
      setAction(undefined)
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        const chunk = dec.decode(value, { stream: true })
        setMessages((m) => [...m.slice(0, -1), { role: 'ASSISTANT', content: m[m.length - 1]!.content + chunk }])
      }
      if (isNew) router.replace(`/mentor?c=${conv.current}`, { scroll: false })
      router.refresh()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError('Connection lost. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-[480px] flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <div className="flex rounded-md border border-line p-0.5 text-sm" role="radiogroup" aria-label="Explanation level">
          {(['BEGINNER', 'PROFESSIONAL'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cn('rounded px-2.5 py-1', mode === m ? 'bg-surface-2 text-ink' : 'text-dim')}>
              {m === 'BEGINNER' ? 'Beginner' : 'Professional'}
            </button>
          ))}
        </div>
        {props.lesson && <span className="truncate rounded bg-accent/10 px-2 py-1 text-xs text-accent">Context: {props.lesson.title}</span>}
        <span className="ml-auto text-xs text-faint">{remaining} messages left this hour</span>
      </div>

      <div className="flex-1 overflow-y-auto py-4">
        {!messages.length && (
          <div className="mx-auto max-w-xl py-8 text-center">
            <h2 className="text-lg font-semibold">Ask anything about DevOps</h2>
            <p className="mt-2 text-sm text-dim">The mentor explains, reviews and quizzes. It cannot run commands or see your machine, so paste error messages and code directly.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {ACTIONS.map(([k, label]) => (
                <button key={k} type="button" onClick={() => setAction(action === k ? undefined : k)} className={cn('rounded-full border px-3 py-1 text-sm', action === k ? 'border-accent text-accent' : 'border-line text-dim hover:text-ink')}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          {messages.map((m, i) =>
            m.role === 'USER' ? (
              <div key={i} className="ml-auto max-w-[85%] rounded-lg bg-surface-2 px-4 py-2.5 text-sm whitespace-pre-wrap">
                {m.content}
              </div>
            ) : (
              <div key={i} className="min-w-0">
                {m.content ? <Markdown className="text-[15px]">{m.content}</Markdown> : <span className="inline-block h-4 w-2 animate-pulse bg-accent" />}
              </div>
            ),
          )}
          <div ref={bottom} />
        </div>
      </div>

      {!props.configured && <p className="mb-2 rounded-md border border-signal/40 bg-signal/10 px-3 py-2 text-sm text-signal">The AI mentor needs a Gemini API key. Add GEMINI_API_KEY to your .env file and restart the app.</p>}
      {error && <p className="mb-2 rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>}
      {action && messages.length > 0 && (
        <div className="mb-2 text-xs text-accent">
          Mode: {ACTIONS.find(([k]) => k === action)?.[1]}{' '}
          <button type="button" className="text-faint underline" onClick={() => setAction(undefined)}>
            clear
          </button>
        </div>
      )}
      <div className="relative">
        <Textarea
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={action ? `${ACTIONS.find(([k]) => k === action)?.[1]} — type your topic, code or error…` : 'Ask a question… (Shift+Enter for a new line)'}
          className="pr-14"
          maxLength={8000}
          disabled={!props.configured}
          aria-label="Message"
        />
        {busy ? (
          <Button type="button" size="sm" variant="secondary" className="absolute right-2 bottom-2" onClick={() => abort.current?.abort()} aria-label="Stop">
            <Square className="size-3.5" />
          </Button>
        ) : (
          <Button type="button" size="sm" className="absolute right-2 bottom-2" onClick={send} disabled={!input.trim() || !props.configured} aria-label="Send">
            <ArrowUp className="size-4" />
          </Button>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-faint">AI answers can be wrong. Check commands before running them, especially anything that deletes or changes infrastructure.</p>
    </div>
  )
}
