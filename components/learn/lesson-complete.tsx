'use client'
import { CheckCircle2, Circle } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toggleLessonComplete } from '@/lib/actions/learning'
import { Button } from '@/components/ui'

export function LessonCompleteButton({ lessonId, initial }: { lessonId: string; initial: boolean }) {
  const [done, setDone] = useState(initial)
  const [msg, setMsg] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant={done ? 'secondary' : 'primary'}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await toggleLessonComplete(lessonId, !done)
            if (r.ok) {
              setDone(!done)
              setMsg(r.message ?? null)
            } else setMsg(r.error)
          })
        }
      >
        {done ? <CheckCircle2 className="size-4 text-ok" /> : <Circle className="size-4" />}
        {done ? 'Completed — mark as not done' : 'Mark lesson complete'}
      </Button>
      {msg && <p className="text-sm text-ok">{msg}</p>}
    </div>
  )
}
