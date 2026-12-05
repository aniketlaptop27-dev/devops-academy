'use client'
import { useState, useTransition } from 'react'
import { NotebookPen } from 'lucide-react'
import { saveNote } from '@/lib/actions/learning'
import { Button, Card, Textarea } from '@/components/ui'

export function QuickNote({ courseId, lessonId, lessonTitle }: { courseId: string; lessonId: string; lessonTitle: string }) {
  const [body, setBody] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <Card className="p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium">
        <NotebookPen className="size-4 text-accent" /> Quick note
      </div>
      <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write something you want to remember from this lesson…" maxLength={20000} />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className={`text-xs ${msg?.ok ? 'text-ok' : 'text-bad'}`}>{msg?.text}</span>
        <Button
          size="sm"
          disabled={pending || !body.trim()}
          onClick={() =>
            start(async () => {
              const r = await saveNote({ title: lessonTitle, body, kind: 'NOTE', tags: [], courseId, lessonId })
              if (r.ok) {
                setBody('')
                setMsg({ ok: true, text: 'Saved to Notes.' })
              } else setMsg({ ok: false, text: r.error })
            })
          }
        >
          Save note
        </Button>
      </div>
    </Card>
  )
}
