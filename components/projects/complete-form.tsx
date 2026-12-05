'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setProjectComplete } from '@/lib/actions/learning'
import { Button, Input, Label } from '@/components/ui'

export function ProjectCompleteForm({ projectId, done, repoUrl }: { projectId: string; done: boolean; repoUrl: string | null }) {
  const [url, setUrl] = useState(repoUrl ?? '')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const save = (complete: boolean) =>
    start(async () => {
      const r = await setProjectComplete(projectId, complete, url.trim())
      setMsg(r.ok ? { ok: true, text: complete ? 'Marked complete.' : 'Marked not complete.' } : { ok: false, text: r.error })
      router.refresh()
    })
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Label htmlFor="repo">Your repository (optional)</Label>
        <Input id="repo" type="url" placeholder="https://github.com/you/project" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={300} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={pending} onClick={() => save(true)}>
          {done ? 'Update' : 'Mark project complete'}
        </Button>
        {done && (
          <Button variant="ghost" disabled={pending} onClick={() => save(false)}>
            Mark not complete
          </Button>
        )}
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </div>
  )
}
