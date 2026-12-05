'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Award, BookOpen, Boxes, CalendarCheck, FlaskConical, LayoutDashboard, ListChecks, MessagesSquare, NotebookPen, Shield, Sparkles, SquareTerminal, Menu, X, Infinity as Logo } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { NAV } from './nav'
import { cn } from '@/lib/utils'

const ICONS = { Award, BookOpen, Boxes, CalendarCheck, FlaskConical, LayoutDashboard, ListChecks, MessagesSquare, NotebookPen, Sparkles, SquareTerminal }

export function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="flex size-7 items-center justify-center rounded-md bg-accent text-accent-ink">
        <Logo className="size-4" />
      </span>
      DevOps Academy
    </Link>
  )
}

function Links({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const path = usePathname()
  const items = [...NAV, ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: 'Shield' as const }] : [])]
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {items.map((item) => {
        const Icon = item.icon === 'Shield' ? Shield : ICONS[item.icon]
        const active = path === item.href || path.startsWith(item.href + '/')
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm transition', active ? 'bg-surface-2 text-ink' : 'text-dim hover:bg-surface-2/60 hover:text-ink')}
            aria-current={active ? 'page' : undefined}
          >
            <Icon className={cn('size-4', active && 'text-accent')} />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function Sidebar({ isAdmin }: { isAdmin: boolean }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-line bg-surface px-3 py-5 lg:flex">
      <div className="px-3">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto">
        <Links isAdmin={isAdmin} />
      </div>
      <p className="px-3 text-xs leading-relaxed text-faint">Playground commands are simulated. Nothing runs on a real server.</p>
    </aside>
  )
}

export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(true)} className="inline-flex size-9 items-center justify-center rounded-md text-dim hover:bg-surface-2" aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 overflow-y-auto border-r border-line bg-surface px-3 py-5">
            <div className="flex items-center justify-between px-3">
              <Brand />
              <button type="button" onClick={() => setOpen(false)} className="text-dim" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <Links isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
          </div>
        </div>,
          document.body,
        )}
    </div>
  )
}
