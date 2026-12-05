import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2, Clock } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { Card, DifficultyBadge, EmptyState, PageHeader } from '@/components/ui'

export const metadata: Metadata = { title: 'Projects' }

export default async function ProjectsPage() {
  const user = await requireUser()
  const projects = await prisma.project.findMany({ where: { published: true }, orderBy: { number: 'asc' } })
  const done = new Set((await prisma.projectCompletion.findMany({ where: { userId: user.id } })).map((p) => p.projectId))
  return (
    <>
      <PageHeader eyebrow="Build your portfolio" title="Projects" description={`${done.size} of ${projects.length} complete. Each project has an architecture diagram, starter files, step-by-step build, tests, troubleshooting, a README template and interview questions.`} />
      {!projects.length && <EmptyState title="No projects yet">Run npm run setup to load the projects.</EmptyState>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <Link key={p.id} href={`/projects/${p.slug}`}>
            <Card className="flex h-full flex-col gap-2 p-5 transition hover:border-accent/50">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-faint">Project {String(p.number).padStart(2, '0')}</span>
                {done.has(p.id) ? <CheckCircle2 className="size-4 text-ok" /> : <DifficultyBadge value={p.difficulty} />}
              </div>
              <div className="font-medium">{p.title}</div>
              <p className="line-clamp-3 flex-1 text-sm text-dim">{p.useCase}</p>
              <div className="flex flex-wrap gap-1 pt-2">
                {strings(p.techStack).slice(0, 4).map((t) => (
                  <span key={t} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-dim">
                    {t}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-1 text-xs text-faint">
                <Clock className="size-3" /> ~{p.estimatedHours} h
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </>
  )
}
