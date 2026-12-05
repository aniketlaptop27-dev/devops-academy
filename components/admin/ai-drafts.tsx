'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { generateDraft, publishDraft, setDraftStatus, updateDraft } from '@/lib/actions/admin'
import { Badge, Button, Card, Input, Label, Select, Textarea } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'

type Draft = { id: string; kind: string; status: string; title: string; content: string; model: string; lesson: string | null; createdAt: string }

export function GenerateForm({ kinds, lessons, configured }: { kinds: Record<string, string>; lessons: { id: string; label: string }[]; configured: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        start(async () => {
          const r = await generateDraft({ kind: f.get('kind'), lessonId: String(f.get('lessonId') ?? '') || undefined, topic: String(f.get('topic') ?? '') })
          setMsg(r.ok ? { ok: true, text: r.message ?? 'Done.' } : { ok: false, text: r.error })
          router.refresh()
        })
      }}
    >
      <div>
        <Label htmlFor="kind">What to generate</Label>
        <Select id="kind" name="kind">
          {Object.entries(kinds).map(([k, v]) => (
            <option key={k} value={k}>
              {k.replace(/_/g, ' ').toLowerCase()} — {v.split(' ').slice(0, 6).join(' ')}…
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor="lessonId">Lesson (gives the AI the lesson text)</Label>
        <Select id="lessonId" name="lessonId">
          <option value="">No lesson — use the topic below</option>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="topic">Topic or extra instructions</Label>
        <Input id="topic" name="topic" maxLength={2000} placeholder="e.g. focus on file permissions with real examples" />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending || !configured}>
          {pending ? 'Generating… (can take ~30 s)' : 'Generate draft'}
        </Button>
        {!configured && <span className="text-sm text-signal">Add GEMINI_API_KEY to .env to enable generation.</span>}
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </form>
  )
}

export function DraftCard({ d }: { d: Draft }) {
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(d.content)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const act = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const r = await fn()
      setMsg(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.error ?? 'Failed.' })
      router.refresh()
    })
  const tone = d.status === 'PUBLISHED' ? 'ok' : d.status === 'APPROVED' ? 'accent' : d.status === 'REJECTED' ? 'bad' : 'warn'
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 font-medium">{d.title}</span>
        <Badge tone={tone}>{d.status.toLowerCase()}</Badge>
        <Badge>AI-generated · {d.model}</Badge>
      </div>
      <div className="mb-3 text-xs text-faint">
        {d.lesson ? `Lesson: ${d.lesson}` : 'Not linked to a lesson'} · {new Date(d.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
      </div>
      {editing ? (
        <Textarea rows={16} value={content} onChange={(e) => setContent(e.target.value)} className="font-mono text-[13px]" />
      ) : (
        <details>
          <summary className="cursor-pointer text-sm text-dim">Read draft</summary>
          <div className="mt-3 max-h-[480px] overflow-y-auto rounded-md border border-line p-4">
            <Markdown className="text-sm">{content}</Markdown>
          </div>
        </details>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {d.status !== 'PUBLISHED' &&
          (editing ? (
            <Button size="sm" disabled={pending} onClick={() => act(async () => { const r = await updateDraft(d.id, content); if (r.ok) setEditing(false); return r })}>
              Save edits
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
          ))}
        {(d.status === 'DRAFT' || d.status === 'REJECTED') && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => act(() => setDraftStatus(d.id, 'APPROVED'))}>
            Approve
          </Button>
        )}
        {d.status === 'DRAFT' && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => setDraftStatus(d.id, 'REJECTED'))}>
            Reject
          </Button>
        )}
        {d.status === 'APPROVED' && (
          <Button size="sm" disabled={pending || !d.lesson} onClick={() => act(() => publishDraft(d.id))} title={!d.lesson ? 'Only lesson-linked drafts can be published' : undefined}>
            Publish to lesson
          </Button>
        )}
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </Card>
  )
}
