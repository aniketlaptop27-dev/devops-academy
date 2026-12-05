'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2 } from 'lucide-react'
import { deleteQuestion, saveQuestion } from '@/lib/actions/admin'
import { Button, Input, Label, Select, Textarea } from '@/components/ui'

export type QuestionDraft = { id?: string; courseId: string; type: string; topic: string; difficulty: string; prompt: string; codeSnippet: string; codeLanguage: string; options: { text: string; isCorrect: boolean }[]; accepted: string[]; explanation: string }

export function QuestionEditor({ initial, courses, onClose }: { initial: QuestionDraft; courses: { id: string; title: string }[]; onClose?: () => void }) {
  const [q, setQ] = useState(initial)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [pending, start] = useTransition()
  const router = useRouter()
  const typed = q.type === 'FILL_BLANK' || q.type === 'COMMAND'
  const set = <K extends keyof QuestionDraft>(k: K, v: QuestionDraft[K]) => setQ((x) => ({ ...x, [k]: v }))
  const setType = (type: string) =>
    setQ((x) => ({ ...x, type, options: type === 'TRUE_FALSE' ? [{ text: 'True', isCorrect: true }, { text: 'False', isCorrect: false }] : x.options.length ? x.options : [{ text: '', isCorrect: true }, { text: '', isCorrect: false }] }))
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await saveQuestion({ ...q, options: typed ? [] : q.options, accepted: typed ? q.accepted.filter(Boolean) : [] }, q.id)
          setMsg(r.ok ? { ok: true, text: r.message ?? 'Saved.' } : { ok: false, text: r.error })
          if (r.ok) {
            router.refresh()
            onClose?.()
          }
        })
      }}
    >
      <div>
        <Label>Course</Label>
        <Select value={q.courseId} onChange={(e) => set('courseId', e.target.value)}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label>Type</Label>
        <Select value={q.type} onChange={(e) => setType(e.target.value)}>
          {['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'FILL_BLANK', 'COMMAND', 'SCENARIO', 'CONFIG'].map((t) => (
            <option key={t} value={t}>
              {t.replace('_', ' ').toLowerCase()}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label>Topic</Label>
        <Input value={q.topic} onChange={(e) => set('topic', e.target.value)} required maxLength={80} />
      </div>
      <div>
        <Label>Difficulty</Label>
        <Select value={q.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
        </Select>
      </div>
      <div className="sm:col-span-2">
        <Label>Question (Markdown)</Label>
        <Textarea rows={3} value={q.prompt} onChange={(e) => set('prompt', e.target.value)} required maxLength={4000} />
      </div>
      <div className="sm:col-span-2 grid gap-4 sm:grid-cols-[1fr_140px]">
        <div>
          <Label>Code / config (optional)</Label>
          <Textarea rows={3} value={q.codeSnippet} onChange={(e) => set('codeSnippet', e.target.value)} className="font-mono text-[13px]" maxLength={4000} />
        </div>
        <div>
          <Label>Language</Label>
          <Input value={q.codeLanguage} onChange={(e) => set('codeLanguage', e.target.value)} placeholder="yaml" maxLength={20} />
        </div>
      </div>
      {typed ? (
        <div className="sm:col-span-2">
          <Label>Accepted answers (one per line; spacing and quotes are normalised)</Label>
          <Textarea rows={3} value={q.accepted.join('\n')} onChange={(e) => set('accepted', e.target.value.split('\n'))} className="font-mono text-[13px]" />
        </div>
      ) : (
        <div className="sm:col-span-2">
          <Label>Options — tick the correct {q.type === 'MULTI_SELECT' ? 'ones' : 'one'}</Label>
          <div className="flex flex-col gap-2">
            {q.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type={q.type === 'MULTI_SELECT' ? 'checkbox' : 'radio'}
                  name="correct"
                  checked={o.isCorrect}
                  onChange={() => set('options', q.options.map((x, j) => (q.type === 'MULTI_SELECT' ? (j === i ? { ...x, isCorrect: !x.isCorrect } : x) : { ...x, isCorrect: j === i })))}
                  aria-label={`Option ${i + 1} correct`}
                />
                <Input value={o.text} onChange={(e) => set('options', q.options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} disabled={q.type === 'TRUE_FALSE'} maxLength={500} />
                {q.type !== 'TRUE_FALSE' && q.options.length > 2 && (
                  <button type="button" onClick={() => set('options', q.options.filter((_, j) => j !== i))} className="p-1 text-faint hover:text-bad" aria-label="Remove option">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            ))}
            {q.type !== 'TRUE_FALSE' && q.options.length < 8 && (
              <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => set('options', [...q.options, { text: '', isCorrect: false }])}>
                <Plus className="size-4" /> Option
              </Button>
            )}
          </div>
        </div>
      )}
      <div className="sm:col-span-2">
        <Label>Explanation (shown after answering)</Label>
        <Textarea rows={2} value={q.explanation} onChange={(e) => set('explanation', e.target.value)} required maxLength={4000} />
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {q.id ? 'Save changes' : 'Add question'}
        </Button>
        {onClose && (
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        )}
        {q.id &&
          (confirm ? (
            <Button type="button" variant="danger" disabled={pending} onClick={() => start(async () => { await deleteQuestion(q.id!); router.refresh(); onClose?.() })}>
              Confirm delete
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => setConfirm(true)}>
              Delete
            </Button>
          ))}
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </form>
  )
}

export function QuestionRow({ draft, courses }: { draft: QuestionDraft; courses: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="px-4 py-3">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-start gap-3 text-left text-sm">
        <span className="w-24 shrink-0 text-xs text-faint">{draft.type.replace('_', ' ').toLowerCase()}</span>
        <span className="min-w-0 flex-1">{draft.prompt.slice(0, 160)}</span>
        <span className="shrink-0 text-xs text-faint">{draft.topic}</span>
      </button>
      {open && (
        <div className="mt-4 border-t border-line pt-4">
          <QuestionEditor initial={draft} courses={courses} onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  )
}

export function NewQuestion({ courses, courseId }: { courses: { id: string; title: string }[]; courseId: string }) {
  const [open, setOpen] = useState(false)
  if (!open)
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" /> New question
      </Button>
    )
  return <QuestionEditor courses={courses} onClose={() => setOpen(false)} initial={{ courseId, type: 'MCQ', topic: '', difficulty: 'BEGINNER', prompt: '', codeSnippet: '', codeLanguage: '', options: [{ text: '', isCorrect: true }, { text: '', isCorrect: false }], accepted: [], explanation: '' }} />
}
