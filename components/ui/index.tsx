import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { ComponentProps, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md'
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:brightness-110',
  secondary: 'border border-line bg-surface-2 text-ink hover:border-accent/60',
  ghost: 'text-dim hover:bg-surface-2 hover:text-ink',
  danger: 'border border-bad/50 text-bad hover:bg-bad/10',
}
const sizes: Record<Size, string> = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm' }
export const buttonClass = (variant: Variant = 'primary', size: Size = 'md', className?: string) =>
  cn('inline-flex items-center justify-center gap-2 rounded-md font-medium transition disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap', variants[variant], sizes[size], className)

export function Button({ variant, size, className, ...props }: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />
}
export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />
}

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('rounded-lg border border-line bg-surface', className)} {...props} />
}

const tones = {
  neutral: 'border-line text-dim',
  accent: 'border-accent/40 text-accent',
  ok: 'border-ok/40 text-ok',
  warn: 'border-signal/40 text-signal',
  bad: 'border-bad/40 text-bad',
}
export function Badge({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: keyof typeof tones }) {
  return <span className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium', tones[tone], className)} {...props} />
}

export function difficultyTone(d: string): keyof typeof tones {
  return d === 'BEGINNER' ? 'ok' : d === 'INTERMEDIATE' ? 'warn' : 'bad'
}
export function DifficultyBadge({ value }: { value: string }) {
  return <Badge tone={difficultyTone(value)}>{value.charAt(0) + value.slice(1).toLowerCase()}</Badge>
}

export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? 'Progress'}>
      <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${v}%` }} />
    </div>
  )
}

const field = 'w-full rounded-md border border-line bg-bg px-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none'
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(field, 'h-10', className)} {...props} />
}
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(field, 'py-2 leading-relaxed', className)} {...props} />
}
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(field, 'h-10', className)} {...props} />
}
export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('mb-1.5 block text-sm font-medium text-ink', className)} {...props} />
}

export function PageHeader({ title, description, eyebrow, actions }: { title: ReactNode; description?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-dim">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-2 border-dashed px-6 py-12 text-center">
      <div className="font-medium">{title}</div>
      {children && <div className="max-w-md text-sm text-dim">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </Card>
  )
}

const calloutTones = { info: 'border-accent/40 bg-accent/5', warn: 'border-signal/40 bg-signal/5', ok: 'border-ok/40 bg-ok/5', bad: 'border-bad/40 bg-bad/5' }
export function Callout({ tone = 'info', title, children, className }: { tone?: keyof typeof calloutTones; title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg border px-4 py-3 text-sm', calloutTones[tone], className)}>
      {title && <div className="mb-1 font-medium">{title}</div>}
      <div className="text-dim">{children}</div>
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <Card className="p-4">
      <div className="text-xs uppercase tracking-wider text-faint">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-dim">{hint}</div>}
    </Card>
  )
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-3 scroll-mt-20 text-lg font-semibold tracking-tight">
      {children}
    </h2>
  )
}
