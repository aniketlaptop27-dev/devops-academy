import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/prisma'
import { Card, Callout, PageHeader } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { PublishToggle } from '@/components/admin/controls'

export const metadata: Metadata = { title: 'Admin · Content' }

export default async function AdminContent() {
  const [courses, labs, projects] = await Promise.all([
    prisma.course.findMany({ orderBy: { order: 'asc' }, include: { modules: { orderBy: { order: 'asc' }, include: { lessons: { orderBy: { order: 'asc' }, include: { _count: { select: { videos: true } } } } } } } }),
    prisma.lab.findMany({ orderBy: { number: 'asc' } }),
    prisma.project.findMany({ orderBy: { number: 'asc' } }),
  ])
  return (
    <>
      <PageHeader eyebrow="Admin" title="Courses & lessons" description="Publish or hide content, edit lessons and attach verified videos." />
      <AdminNav active="/admin/content" />
      <Callout className="mb-6">Course material lives in the <code className="font-mono">content/</code> folder. Edits made here are saved to the database; running <code className="font-mono">npm run setup</code> again re-applies the files and replaces edited lesson text (videos you add are kept).</Callout>
      <div className="flex flex-col gap-4">
        {courses.map((c) => (
          <details key={c.id} className="rounded-lg border border-line bg-surface">
            <summary className="flex cursor-pointer items-center gap-3 px-4 py-3">
              <span className="font-mono text-xs text-faint">{String(c.order).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1 font-medium">{c.title}</span>
              <span className="text-xs text-faint">{c.modules.reduce((n, m) => n + m.lessons.length, 0)} lessons</span>
              <PublishToggle kind="course" id={c.id} published={c.published} />
            </summary>
            <div className="divide-y divide-line border-t border-line">
              {c.modules.flatMap((m) =>
                m.lessons.map((l) => (
                  <div key={l.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="w-40 shrink-0 truncate text-xs text-faint">{m.title}</span>
                    <Link href={`/admin/lessons/${l.id}`} className="min-w-0 flex-1 truncate hover:text-accent">
                      {l.title}
                    </Link>
                    <span className="text-xs text-faint">{l._count.videos} videos</span>
                    <PublishToggle kind="lesson" id={l.id} published={l.published} />
                  </div>
                )),
              )}
            </div>
          </details>
        ))}
      </div>
      <h2 className="mt-10 mb-3 text-lg font-semibold">Labs & projects</h2>
      <Card className="divide-y divide-line">
        {labs.map((l) => (
          <div key={l.id} className="flex items-center gap-3 px-4 py-2 text-sm">
            <span className="w-16 text-xs text-faint">Lab {l.number}</span>
            <span className="min-w-0 flex-1 truncate">{l.title}</span>
            <PublishToggle kind="lab" id={l.id} published={l.published} />
          </div>
        ))}
        {projects.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-2 text-sm">
            <span className="w-16 text-xs text-faint">Proj {p.number}</span>
            <span className="min-w-0 flex-1 truncate">{p.title}</span>
            <PublishToggle kind="project" id={p.id} published={p.published} />
          </div>
        ))}
      </Card>
    </>
  )
}
