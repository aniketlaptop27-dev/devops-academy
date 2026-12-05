'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setPublished, setRole } from '@/lib/actions/admin'
import { cn } from '@/lib/utils'

export function PublishToggle({ kind, id, published }: { kind: Parameters<typeof setPublished>[0]; id: string; published: boolean }) {
  const [on, setOn] = useState(published)
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setPublished(kind, id, !on)
          if (r.ok) setOn(!on)
          router.refresh()
        })
      }
      className={cn('inline-flex h-6 shrink-0 items-center rounded-full border px-2 text-xs font-medium transition disabled:opacity-50', on ? 'border-ok/50 text-ok' : 'border-line text-faint')}
    >
      {on ? 'Published' : 'Hidden'}
    </button>
  )
}

export function RoleSelect({ userId, role, self }: { userId: string; role: string; self: boolean }) {
  const [value, setValue] = useState(role)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <span className="flex items-center gap-2">
      <select
        value={value}
        disabled={pending || self}
        onChange={(e) => {
          const next = e.target.value
          start(async () => {
            const r = await setRole(userId, next)
            if (r.ok) {
              setValue(next)
              setError(null)
            } else setError(r.error)
          })
        }}
        className="h-8 rounded-md border border-line bg-surface px-2 text-sm"
        aria-label="Role"
        title={self ? 'You cannot change your own role' : undefined}
      >
        <option value="student">Student</option>
        <option value="instructor">Instructor</option>
        <option value="admin">Admin</option>
      </select>
      {error && <span className="text-xs text-bad">{error}</span>}
    </span>
  )
}
