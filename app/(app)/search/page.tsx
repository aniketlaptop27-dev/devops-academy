import type { Metadata } from 'next'
import Link from 'next/link'
import Form from 'next/form'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { Card, Input, PageHeader } from '@/components/ui'

export const metadata: Metadata = { title: 'Search' }

type Hit = { href: string; title: string; kind: string; snippet?: string }

function snippet(text: string, q: string) {
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return undefined
  const start = Math.max(0, i - 60)
  return (start ? '…' : '') + text.slice(start, i + q.length + 80).replace(/[#*`>\n]+/g, ' ').trim() + '…'
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser()
  const q = ((await searchParams).q ?? '').trim().slice(0, 80)
  let hits: Hit[] = []
  if (q.length >= 2) {
    const c = { contains: q }
    const [courses, lessons, days, labs, projects, exercises, interview, notes] = await Promise.all([
      prisma.course.findMany({ where: { published: true, OR: [{ title: c }, { summary: c }, { description: c }] }, take: 10 }),
      prisma.lesson.findMany({ where: { published: true, OR: [{ title: c }, { content: c }] }, take: 25, include: { module: { include: { course: true } } } }),
      prisma.challengeDay.findMany({ where: { OR: [{ title: c }, { notes: c }, { summary: c }] }, take: 10 }),
      prisma.lab.findMany({ where: { published: true, OR: [{ title: c }, { objective: c }, { theory: c }] }, take: 10 }),
      prisma.project.findMany({ where: { published: true, OR: [{ title: c }, { overview: c }, { useCase: c }] }, take: 10 }),
      prisma.playgroundExercise.findMany({ where: { published: true, OR: [{ title: c }, { objective: c }, { description: c }] }, take: 10 }),
      prisma.interviewQuestion.findMany({ where: { published: true, OR: [{ question: c }, { answer: c }] }, take: 10 }),
      prisma.personalNote.findMany({ where: { userId: user.id, OR: [{ title: c }, { body: c }] }, take: 10 }),
    ])
    hits = [
      ...courses.map((x) => ({ href: `/courses/${x.slug}`, title: x.title, kind: 'Course', snippet: x.summary })),
      ...lessons.map((x) => ({ href: `/courses/${x.module.course.slug}/${x.slug}`, title: x.title, kind: `Lesson · ${x.module.course.title}`, snippet: snippet(x.content, q) })),
      ...days.map((x) => ({ href: `/challenge/day/${x.dayNumber}`, title: `Day ${x.dayNumber}: ${x.title}`, kind: 'Challenge', snippet: snippet(x.notes, q) ?? x.summary })),
      ...labs.map((x) => ({ href: `/labs/${x.slug}`, title: x.title, kind: 'Lab', snippet: x.objective })),
      ...projects.map((x) => ({ href: `/projects/${x.slug}`, title: x.title, kind: 'Project', snippet: x.useCase })),
      ...exercises.map((x) => ({ href: `/playground/${x.slug}`, title: x.title, kind: 'Playground', snippet: x.objective })),
      ...interview.map((x) => ({ href: `/interview?c=${x.category}`, title: x.question, kind: 'Interview', snippet: snippet(x.answer, q) })),
      ...notes.map((x) => ({ href: '/notes', title: x.title, kind: 'Your note', snippet: snippet(x.body, q) })),
    ]
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Search" />
      <Form action="/search" className="mb-6">
        <Input name="q" defaultValue={q} placeholder="Search for a command, tool or topic…" autoFocus aria-label="Search" />
      </Form>
      {q.length >= 2 && <p className="mb-4 text-sm text-dim">{hits.length ? `${hits.length} results for “${q}”` : `No results for “${q}”. Try a shorter word, like a tool name or command.`}</p>}
      <div className="flex flex-col gap-2">
        {hits.map((h, i) => (
          <Link key={i} href={h.href}>
            <Card className="p-4 transition hover:border-accent/50">
              <div className="text-xs text-faint">{h.kind}</div>
              <div className="font-medium">{h.title}</div>
              {h.snippet && <p className="mt-1 line-clamp-2 text-sm text-dim">{h.snippet}</p>}
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
