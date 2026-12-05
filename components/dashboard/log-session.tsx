'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { logStudySession } from '@/lib/actions/learning'
import { Button, Input } from '@/components/ui'

export function LogSession() {
  const [minutes, setMinutes] = useState('30')
  const [label, setLabel] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await logStudySession(Number(minutes), label || 'Self-study')
          setMsg(r.ok ? { ok: true, text: 'Logged.' } : { ok: false, text: r.error })
          if (r.ok) {
            setLabel('')
            router.refresh()
          }
        })
      }}
    >
      <Input className="h-8 w-20" type="number" min={5} max={480} value={minutes} onChange={(e) => setMinutes(e.target.value)} aria-label="Minutes" />
      <Input className="h-8 min-w-0 flex-1" placeholder="What did you study? (e.g. lab on my VM)" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} aria-label="Description" />
      <Button size="sm" type="submit" disabled={pending}>
        Log time
      </Button>
      {msg && <span className={`w-full text-xs ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
    </form>
  )
}
