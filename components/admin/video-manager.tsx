'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { addVideo, deleteVideo, setVideoVerified } from '@/lib/actions/admin'
import { Badge, Button, Callout, Input, Label, Select, Textarea } from '@/components/ui'

type V = { id: string; title: string; source: string; url: string | null; channel: string | null; verifiedAt: string | null }

export function VideoManager({ videos, lessonId, challengeDayId }: { videos: V[]; lessonId?: string; challengeDayId?: string }) {
  const [source, setSource] = useState('EXTERNAL_EMBED')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const act = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const r = await fn()
      setMsg(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.error ?? 'Failed.' })
      router.refresh()
    })
  return (
    <div className="flex flex-col gap-4">
      {videos.length > 0 && (
        <ul className="flex flex-col gap-2">
          {videos.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{v.title}</span>
              <Badge>{v.source.replace('_', ' ').toLowerCase()}</Badge>
              {v.url && (
                <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline">
                  open ↗
                </a>
              )}
              {v.source !== 'AI_SCRIPT' && (
                <button type="button" disabled={pending} onClick={() => act(() => setVideoVerified(v.id, !v.verifiedAt))} className={`rounded border px-2 py-0.5 text-xs ${v.verifiedAt ? 'border-ok/50 text-ok' : 'border-signal/50 text-signal'}`}>
                  {v.verifiedAt ? 'Verified' : 'Unverified (hidden)'}
                </button>
              )}
              <button type="button" disabled={pending} onClick={() => act(() => deleteVideo(v.id))} className="p-1 text-faint hover:text-bad" aria-label="Delete video">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const f = new FormData(form)
          act(async () => {
            const r = await addVideo({
              title: String(f.get('title')),
              source,
              url: String(f.get('url') ?? '') || undefined,
              channel: String(f.get('channel') ?? '') || undefined,
              script: String(f.get('script') ?? '') || undefined,
              transcript: String(f.get('transcript') ?? '') || undefined,
              verified: f.get('verified') === 'on',
              lessonId,
              challengeDayId,
            })
            if (r.ok) form.reset()
            return r
          })
        }}
      >
        <div className="sm:col-span-2">
          <Label htmlFor="v-title">Title</Label>
          <Input id="v-title" name="title" required maxLength={160} />
        </div>
        <div>
          <Label htmlFor="v-source">Type</Label>
          <Select id="v-source" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="EXTERNAL_EMBED">External video (YouTube or other link)</option>
            <option value="AI_SCRIPT">AI-generated script (text only)</option>
            <option value="AI_AUDIO">AI-generated audio file (URL)</option>
            <option value="AI_RENDERED">AI-rendered video file (URL)</option>
          </Select>
        </div>
        {source !== 'AI_SCRIPT' && (
          <div>
            <Label htmlFor="v-url">URL</Label>
            <Input id="v-url" name="url" type="url" placeholder="https://www.youtube.com/watch?v=…" required maxLength={500} />
          </div>
        )}
        {source === 'EXTERNAL_EMBED' && (
          <div>
            <Label htmlFor="v-channel">Channel / author (for credit)</Label>
            <Input id="v-channel" name="channel" maxLength={120} />
          </div>
        )}
        {source === 'AI_SCRIPT' ? (
          <div className="sm:col-span-2">
            <Label htmlFor="v-script">Script (Markdown)</Label>
            <Textarea id="v-script" name="script" rows={6} maxLength={100000} />
          </div>
        ) : (
          <div className="sm:col-span-2">
            <Label htmlFor="v-transcript">Transcript (optional)</Label>
            <Textarea id="v-transcript" name="transcript" rows={3} maxLength={100000} />
          </div>
        )}
        {source !== 'AI_SCRIPT' && (
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="verified" className="mt-1" />
            <span>I opened this link myself: it plays, it is relevant to this lesson, and it is from a trustworthy source. (Unverified videos stay hidden from learners.)</span>
          </label>
        )}
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" size="sm" disabled={pending}>
            Add video
          </Button>
          {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
        </div>
      </form>
      <Callout tone="warn">Never paste links you have not watched. Learners only see external videos you mark as verified, and every entry is labelled with its type.</Callout>
    </div>
  )
}
