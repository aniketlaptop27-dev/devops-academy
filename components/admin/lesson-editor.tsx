'use client'
import { useState, useTransition } from 'react'
import { updateLesson } from '@/lib/actions/admin'
import { Button, Input, Label, Textarea } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'

export function LessonEditor({ lesson }: { lesson: { id: string; title: string; summary: string | null; content: string; durationMinutes: number } }) {
  const [content, setContent] = useState(lesson.content)
  const [preview, setPreview] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        start(async () => {
          const r = await updateLesson(lesson.id, { title: String(f.get('title')), summary: String(f.get('summary') ?? ''), content, durationMinutes: Number(f.get('duration')) })
          setMsg(r.ok ? { ok: true, text: r.message ?? 'Saved.' } : { ok: false, text: r.error })
        })
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div>
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" defaultValue={lesson.title} required maxLength={160} />
        </div>
        <div>
          <Label htmlFor="duration">Minutes</Label>
          <Input id="duration" name="duration" type="number" min={1} max={600} defaultValue={lesson.durationMinutes} />
        </div>
      </div>
      <div>
        <Label htmlFor="summary">Summary</Label>
        <Input id="summary" name="summary" defaultValue={lesson.summary ?? ''} maxLength={500} />
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label htmlFor="content" className="mb-0">
            Content (Markdown)
          </Label>
          <button type="button" className="text-xs text-accent" onClick={() => setPreview((p) => !p)}>
            {preview ? 'Edit' : 'Preview'}
          </button>
        </div>
        {preview ? (
          <div className="rounded-md border border-line p-4">
            <Markdown>{content}</Markdown>
          </div>
        ) : (
          <Textarea id="content" rows={24} value={content} onChange={(e) => setContent(e.target.value)} className="font-mono text-[13px]" />
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          Save lesson
        </Button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </form>
  )
}
