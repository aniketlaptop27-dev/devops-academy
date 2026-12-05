'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { challengeControl, startChallenge } from '@/lib/actions/learning'
import { Button, Card } from '@/components/ui'
import { cn } from '@/lib/utils'

const MODES = [
  { value: 'FLEXIBLE', title: 'Flexible', body: 'Open any published day in any order. Good if you already know some topics.' },
  { value: 'SEQUENTIAL', title: 'Sequential', body: 'Each day unlocks when the previous one is complete. Best for beginners.' },
] as const

export function StartChallenge() {
  const [mode, setMode] = useState<'FLEXIBLE' | 'SEQUENTIAL'>('SEQUENTIAL')
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold">Choose how you want to progress</h2>
      <p className="mt-1 text-sm text-dim">You can switch modes later. Days are numbered 1–30 — they are not tied to calendar dates, so you can take breaks.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {MODES.map((m) => (
          <button key={m.value} type="button" onClick={() => setMode(m.value)} className={cn('rounded-lg border p-4 text-left transition', mode === m.value ? 'border-accent bg-accent/5' : 'border-line hover:border-accent/50')} aria-pressed={mode === m.value}>
            <div className="font-medium">{m.title}</div>
            <div className="mt-1 text-sm text-dim">{m.body}</div>
          </button>
        ))}
      </div>
      <Button className="mt-5" disabled={pending} onClick={() => start(async () => { await startChallenge(mode); router.refresh() })}>
        Start the 30-Day Challenge
      </Button>
    </Card>
  )
}

export function ChallengeControls({ status, mode }: { status: string; mode: string }) {
  const [pending, start] = useTransition()
  const [confirmRestart, setConfirmRestart] = useState(false)
  const router = useRouter()
  const run = (a: 'pause' | 'resume' | 'restart' | 'mode', v?: string) =>
    start(async () => {
      await challengeControl(a, v)
      setConfirmRestart(false)
      router.refresh()
    })
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={mode} disabled={pending} onChange={(e) => run('mode', e.target.value)} className="h-8 rounded-md border border-line bg-surface px-2 text-sm" aria-label="Challenge mode">
        <option value="SEQUENTIAL">Sequential mode</option>
        <option value="FLEXIBLE">Flexible mode</option>
      </select>
      {status === 'PAUSED' ? (
        <Button size="sm" disabled={pending} onClick={() => run('resume')}>
          <Play className="size-4" /> Resume
        </Button>
      ) : status === 'ACTIVE' ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run('pause')}>
          <Pause className="size-4" /> Pause
        </Button>
      ) : null}
      {confirmRestart ? (
        <span className="flex items-center gap-2 text-sm">
          <span className="text-dim">Clear all day progress?</span>
          <Button size="sm" variant="danger" disabled={pending} onClick={() => run('restart')}>
            Yes, restart
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmRestart(false)}>
            Cancel
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmRestart(true)}>
          <RotateCcw className="size-4" /> Restart
        </Button>
      )}
    </div>
  )
}
