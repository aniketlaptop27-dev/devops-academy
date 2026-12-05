import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { Card, PageHeader, SectionTitle } from '@/components/ui'
import { NotesBoard } from '@/components/notes/notes-board'

export const metadata: Metadata = { title: 'Notes & Bookmarks' }

export default async function NotesPage() {
  const user = await requireUser()
  const [notes, courses, bookmarks] = await Promise.all([
    prisma.personalNote.findMany({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' }, include: { course: { select: { title: true } } } }),
    prisma.course.findMany({ orderBy: { order: 'asc' }, select: { id: true, title: true } }),
    prisma.bookmark.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
  ])
  const ids = (t: string) => bookmarks.filter((b) => b.targetType === t).map((b) => b.targetId)
  const [lessons, days, labs, projects, exercises] = await Promise.all([
    prisma.lesson.findMany({ where: { id: { in: ids('LESSON') } }, include: { module: { include: { course: true } } } }),
    prisma.challengeDay.findMany({ where: { id: { in: ids('CHALLENGE_DAY') } } }),
    prisma.lab.findMany({ where: { id: { in: ids('LAB') } } }),
    prisma.project.findMany({ where: { id: { in: ids('PROJECT') } } }),
    prisma.playgroundExercise.findMany({ where: { id: { in: ids('PLAYGROUND_EXERCISE') } } }),
  ])
  const links = [
    ...lessons.map((l) => ({ id: l.id, href: `/courses/${l.module.course.slug}/${l.slug}`, label: l.title, kind: 'Lesson' })),
    ...days.map((d) => ({ id: d.id, href: `/challenge/day/${d.dayNumber}`, label: `Day ${d.dayNumber}: ${d.title}`, kind: 'Challenge' })),
    ...labs.map((l) => ({ id: l.id, href: `/labs/${l.slug}`, label: l.title, kind: 'Lab' })),
    ...projects.map((p) => ({ id: p.id, href: `/projects/${p.slug}`, label: p.title, kind: 'Project' })),
    ...exercises.map((e) => ({ id: e.id, href: `/playground/${e.slug}`, label: e.title, kind: 'Playground' })),
  ]
  return (
    <>
      <PageHeader eyebrow="Your library" title="Notes & Bookmarks" description="Personal notes, saved commands and code snippets, plus everything you have bookmarked. Only you can see these." />
      <section className="mb-10">
        <SectionTitle>Bookmarks</SectionTitle>
        {links.length ? (
          <Card className="divide-y divide-line">
            {links.map((l) => (
              <Link key={l.id} href={l.href} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2/50">
                <span className="w-20 shrink-0 text-xs text-faint">{l.kind}</span>
                <span className="truncate">{l.label}</span>
              </Link>
            ))}
          </Card>
        ) : (
          <p className="text-sm text-dim">Use the Bookmark button on lessons, challenge days, labs, projects and exercises to save them here.</p>
        )}
      </section>
      <section>
        <SectionTitle>Notes</SectionTitle>
        <NotesBoard
          courses={courses}
          notes={notes.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, language: n.language, tags: strings(n.tags), course: n.course?.title ?? null, updatedAt: n.updatedAt.toISOString() }))}
        />
      </section>
    </>
  )
}
