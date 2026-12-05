'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogOut, User } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { authClient } from '@/lib/auth/client'

export function UserMenu({ name, email, role }: { name: string; email: string; role: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const router = useRouter()
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const initials = name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex size-9 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-semibold" aria-label="Account menu" aria-expanded={open}>
        {initials || <User className="size-4" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-60 rounded-lg border border-line bg-surface p-1 shadow-xl">
          <div className="border-b border-line px-3 py-2">
            <div className="truncate text-sm font-medium">{name}</div>
            <div className="truncate text-xs text-dim">{email}</div>
            <div className="mt-1 text-xs capitalize text-faint">{role}</div>
          </div>
          <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-dim hover:bg-surface-2 hover:text-ink">
            <User className="size-4" /> Profile & settings
          </Link>
          <button
            type="button"
            onClick={async () => {
              await authClient.signOut()
              router.push('/')
              router.refresh()
            }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-dim hover:bg-surface-2 hover:text-ink"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}
