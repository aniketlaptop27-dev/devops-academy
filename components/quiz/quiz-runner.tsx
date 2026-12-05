'use client'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { Clock } from 'lucide-react'
import { finishQuiz } from '@/lib/actions/quiz'
import { Button, Card, Input } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { cn } from '@/lib/utils'

type Q = { id: string; type: string; prompt: string; codeSnippet: string | null; codeLanguage: string | null; topic: string; answers: { id: string; text: string }[] }
type Answers = Record<string, string | string[]>

const TYPE_LABEL: Record<string, string> = { MCQ: 'Choose one', MULTI_SELECT: 'Choose all that apply', TRUE_FALSE: 'True or false', FILL_BLANK: 'Fill in the blank', COMMAND: 'Type the command', SCENARIO: 'Scenario', CONFIG: 'Read the configuration' }

export function QuizRunner({ attemptId, questions, startedAt, timeLimitSeconds }: { attemptId: string; questions: Q[]; startedAt: string; timeLimitSeconds: number | null }) {
  const storageKey = `quiz:${attemptId}`
  const [answers, setAnswers] = useState<Answers>({})
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}') as Answers
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore answers saved in this tab
      setAnswers(saved)
    } catch {}
    setRestored(true)
  }, [storageKey])
  const [index, setIndex] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const deadline = useMemo(() => (timeLimitSeconds ? new Date(startedAt).getTime() + timeLimitSeconds * 1000 : null), [startedAt, timeLimitSeconds])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!restored) return
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(answers))
    } catch {}
  }, [answers, storageKey, restored])

  const submit = () =>
    start(async () => {
      setError(null)
      const r = await finishQuiz(attemptId, answers)
      if (r && !r.ok) setError(r.error)
      else
        try {
          sessionStorage.removeItem(storageKey)
        } catch {}
    })

  useEffect(() => {
    if (!deadline) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [deadline])
  const remaining = deadline ? Math.max(0, Math.round((deadline - now) / 1000)) : null
  const autoSubmitted = useRef(false)
  useEffect(() => {
    if (remaining === 0 && !autoSubmitted.current && !pending) {
      autoSubmitted.current = true
      submit()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining])

  const q = questions[index]!
  const set = (v: string | string[]) => setAnswers((a) => ({ ...a, [q.id]: v }))
  const answered = (id: string) => {
    const v = answers[id]
    return Array.isArray(v) ? v.length > 0 : Boolean(v?.trim())
  }
  const count = questions.filter((x) => answered(x.id)).length

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_220px]">
      <Card className="min-w-0 p-6">
        <div className="mb-4 flex items-center justify-between text-xs text-faint">
          <span>
            Question {index + 1} of {questions.length} · {TYPE_LABEL[q.type] ?? q.type}
          </span>
          <span>{q.topic}</span>
        </div>
        <Markdown className="text-[15px]">{q.prompt}</Markdown>
        {q.codeSnippet && <Markdown>{'```' + (q.codeLanguage ?? '') + '\n' + q.codeSnippet + '\n```'}</Markdown>}
        <div className="mt-5">
          {q.type === 'FILL_BLANK' || q.type === 'COMMAND' ? (
            <Input
              value={(answers[q.id] as string) ?? ''}
              onChange={(e) => set(e.target.value)}
              placeholder={q.type === 'COMMAND' ? 'e.g. ls -la' : 'Your answer'}
              className={q.type === 'COMMAND' ? 'font-mono' : ''}
              maxLength={300}
              autoComplete="off"
              spellCheck={false}
              aria-label="Your answer"
            />
          ) : (
            <div className="flex flex-col gap-2" role={q.type === 'MULTI_SELECT' ? 'group' : 'radiogroup'}>
              {q.answers.map((a) => {
                const multi = q.type === 'MULTI_SELECT'
                const cur = answers[q.id]
                const on = multi ? Array.isArray(cur) && cur.includes(a.id) : cur === a.id
                return (
                  <button
                    key={a.id}
                    type="button"
                    role={multi ? 'checkbox' : 'radio'}
                    aria-checked={on}
                    onClick={() => (multi ? set(on ? (cur as string[]).filter((x) => x !== a.id) : [...((cur as string[]) ?? []), a.id]) : set(a.id))}
                    className={cn('flex items-start gap-3 rounded-md border px-4 py-3 text-left text-sm transition', on ? 'border-accent bg-accent/10' : 'border-line hover:border-accent/50')}
                  >
                    <span className={cn('mt-0.5 size-4 shrink-0 border', multi ? 'rounded' : 'rounded-full', on ? 'border-accent bg-accent' : 'border-faint')} />
                    <span className="min-w-0">{a.text}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-between gap-3">
          <Button variant="ghost" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            Previous
          </Button>
          {index < questions.length - 1 ? (
            <Button variant="secondary" onClick={() => setIndex((i) => i + 1)}>
              Next
            </Button>
          ) : (
            <Button onClick={submit} disabled={pending}>
              {pending ? 'Submitting…' : 'Submit answers'}
            </Button>
          )}
        </div>
        {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      </Card>
      <aside className="flex flex-col gap-4">
        {remaining !== null && (
          <Card className={cn('p-4', remaining < 60 && 'border-bad/50')}>
            <div className="flex items-center gap-2 text-xs text-faint">
              <Clock className="size-3.5" /> Time left
            </div>
            <div className={cn('mt-1 font-mono text-2xl tabular-nums', remaining < 60 && 'text-bad')} aria-live="polite">
              {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
            </div>
          </Card>
        )}
        <Card className="p-4">
          <div className="mb-3 text-xs text-faint">
            {count}/{questions.length} answered
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {questions.map((x, i) => (
              <button key={x.id} type="button" onClick={() => setIndex(i)} className={cn('flex h-8 items-center justify-center rounded text-xs tabular-nums', i === index ? 'bg-accent text-accent-ink' : answered(x.id) ? 'bg-surface-2 text-ink' : 'border border-line text-faint')} aria-label={`Question ${i + 1}`}>
                {i + 1}
              </button>
            ))}
          </div>
          <Button className="mt-4 w-full" variant="secondary" size="sm" onClick={submit} disabled={pending}>
            Submit now
          </Button>
        </Card>
      </aside>
    </div>
  )
}
