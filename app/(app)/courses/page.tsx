import type { Metadata } from 'next'
import Link from 'next/link'
import { Clock } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { Card, DifficultyBadge, PageHeader, Progress } from '@/components/ui'

export const metadata: Metadata = { title: 'Course Library' }

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const user = await requireUser()
  const { level } = await searchParams
  const difficulty = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].includes(level ?? '') ? (level as 'BEGINNER') : undefined
  const courses = await prisma.course.findMany({
    where: { published: true, difficulty },
    orderBy: { order: 'asc' },
    include: { modules: { include: { lessons: { where: { published: true }, select: { id: true } } } } },
  })
  const done = await prisma.lessonProgress.findMany({ where: { userId: user.id, status: 'COMPLETED' }, select: { lessonId: true } })
  const doneSet = new Set(done.map((d) => d.lessonId))
  const filters = [
    { label: 'All', value: undefined },
    { label: 'Beginner', value: 'BEGINNER' },
    { label: 'Intermediate', value: 'INTERMEDIATE' },
    { label: 'Advanced', value: 'ADVANCED' },
  ]
  return (
    <>
      <PageHeader eyebrow="Learn" title="Course Library" description="Fifteen courses in a recommended order. Each has written lessons, a quiz, a hands-on lab and links to the official documentation." />
      <div className="mb-6 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link key={f.label} href={f.value ? `/courses?level=${f.value}` : '/courses'} className={`rounded-full border px-3 py-1 text-sm ${difficulty === f.value ? 'border-accent text-accent' : 'border-line text-dim hover:text-ink'}`}>
            {f.label}
          </Link>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((c) => {
          const ids = c.modules.flatMap((m) => m.lessons.map((l) => l.id))
          const completed = ids.filter((i) => doneSet.has(i)).length
          const pct = ids.length ? Math.round((completed / ids.length) * 100) : 0
          return (
            <Link key={c.id} href={`/courses/${c.slug}`} className="group">
              <Card className="flex h-full flex-col p-5 transition group-hover:border-accent/50">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-xs text-faint">{String(c.order).padStart(2, '0')}</span>
                  <DifficultyBadge value={c.difficulty} />
                </div>
                <h2 className="font-semibold tracking-tight">{c.title}</h2>
                <p className="mt-2 line-clamp-3 flex-1 text-sm text-dim">{c.summary}</p>
                <div className="mt-4 flex flex-wrap gap-1">
                  {strings(c.tools).slice(0, 4).map((t) => (
                    <span key={t} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-dim">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-faint">
                  <span>{ids.length ? `${ids.length} lessons` : 'Lessons planned'}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="size-3" /> ~{c.estimatedHours} h
                  </span>
                </div>
                {ids.length > 0 && <Progress value={pct} className="mt-3" label={`${c.title} progress`} />}
              </Card>
            </Link>
          )
        })}
      </div>
    </>
  )
}
