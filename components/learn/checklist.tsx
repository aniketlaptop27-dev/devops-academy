'use client'
import { Check } from 'lucide-react'
import { useState, useTransition } from 'react'
import { cn } from '@/lib/utils'

type Save = (done: number[]) => Promise<{ ok: boolean; error?: string; complete?: boolean; message?: string }>

export function Checklist({ items, initial, save, disabled, completeText }: { items: string[]; initial: number[]; save: Save; disabled?: boolean; completeText?: string }) {
  const [done, setDone] = useState<number[]>(initial)
  const [status, setStatus] = useState<{ tone: 'ok' | 'bad' | 'dim'; text: string } | null>(null)
  const [pending, start] = useTransition()
  const toggle = (i: number) => {
    const next = done.includes(i) ? done.filter((x) => x !== i) : [...done, i].sort((a, b) => a - b)
    setDone(next)
    start(async () => {
      const r = await save(next)
      if (!r.ok) {
        setDone(done)
        setStatus({ tone: 'bad', text: r.error ?? 'Could not save.' })
      } else if (r.complete) setStatus({ tone: 'ok', text: completeText ?? 'Complete!' })
      else setStatus(r.message ? { tone: 'dim', text: r.message } : null)
    })
  }
  return (
    <div>
      <ul className="flex flex-col gap-2">
        {items.map((item, i) => {
          const on = done.includes(i)
          return (
            <li key={i}>
              <button
                type="button"
                disabled={disabled || pending}
                onClick={() => toggle(i)}
                className={cn('flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left text-sm transition disabled:opacity-60', on ? 'border-ok/40 bg-ok/5' : 'border-line bg-surface hover:border-accent/50')}
                aria-pressed={on}
              >
                <span className={cn('mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border', on ? 'border-ok bg-ok text-bg' : 'border-faint')}>{on && <Check className="size-3" />}</span>
                <span className={cn(on && 'text-dim line-through decoration-faint')}>{item}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex items-center justify-between text-xs text-faint">
        <span>
          {done.length}/{items.length} done{pending && ' · saving…'}
        </span>
        {status && <span className={status.tone === 'ok' ? 'text-ok' : status.tone === 'bad' ? 'text-bad' : 'text-dim'}>{status.text}</span>}
      </div>
    </div>
  )
}
