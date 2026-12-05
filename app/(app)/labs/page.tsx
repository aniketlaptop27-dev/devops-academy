import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { Callout, Card, DifficultyBadge, EmptyState, PageHeader } from '@/components/ui'

export const metadata: Metadata = { title: 'Labs' }

export default async function LabsPage() {
  const user = await requireUser()
  const labs = await prisma.lab.findMany({ where: { published: true }, orderBy: { number: 'asc' }, include: { course: { select: { title: true } } } })
  const done = new Set((await prisma.labCompletion.findMany({ where: { userId: user.id, completedAt: { not: null } } })).map((c) => c.labId))
  return (
    <>
      <PageHeader eyebrow="Hands-on" title="Labs" description="Guided exercises you run on your own computer or a free-tier account, with expected output and troubleshooting for each step." />
      <Callout tone="warn" className="mb-8" title="Run labs in a safe place">
        Labs use real tools. Use a virtual machine, WSL or a disposable cloud account, and read each command before you run it. Cloud labs point out anything that could cost money and show how to clean up.
      </Callout>
      {!labs.length && <EmptyState title="No labs yet">Run npm run setup to load the labs.</EmptyState>}
      <div className="grid gap-3 sm:grid-cols-2">
        {labs.map((l) => (
          <Link key={l.id} href={`/labs/${l.slug}`}>
            <Card className="flex h-full flex-col gap-2 p-5 transition hover:border-accent/50">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-faint">Lab {String(l.number).padStart(2, '0')}</span>
                {done.has(l.id) ? <CheckCircle2 className="size-4 text-ok" /> : <DifficultyBadge value={l.difficulty} />}
              </div>
              <div className="font-medium">{l.title}</div>
              <p className="line-clamp-2 text-sm text-dim">{l.objective}</p>
              <div className="mt-auto pt-2 text-xs text-faint">
                {l.course?.title} · {strings(l.tools).join(', ')}
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}
