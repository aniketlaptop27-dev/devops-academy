import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/database/prisma'
import { Card, PageHeader, SectionTitle } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { LessonEditor } from '@/components/admin/lesson-editor'
import { VideoManager } from '@/components/admin/video-manager'

export const metadata: Metadata = { title: 'Admin · Edit lesson' }

export default async function EditLesson({ params }: { params: Promise<{ id: string }> }) {
  const lesson = await prisma.lesson.findUnique({ where: { id: (await params).id }, include: { videos: { orderBy: { order: 'asc' } }, module: { include: { course: true } } } })
  if (!lesson) notFound()
  return (
    <>
      <PageHeader eyebrow={<Link href="/admin/content" className="hover:text-ink">Admin · {lesson.module.course.title}</Link>} title={lesson.title} actions={<Link href={`/courses/${lesson.module.course.slug}/${lesson.slug}`} className="text-sm text-accent hover:underline">View as learner →</Link>} />
      <AdminNav active="/admin/content" />
      <SectionTitle>Videos</SectionTitle>
      <Card className="mb-10 p-5">
        <VideoManager lessonId={lesson.id} videos={lesson.videos.map((v) => ({ id: v.id, title: v.title, source: v.source, url: v.url, channel: v.channel, verifiedAt: v.verifiedAt?.toISOString() ?? null }))} />
      </Card>
      <SectionTitle>Lesson</SectionTitle>
      <Card className="p-5">
        <LessonEditor lesson={{ id: lesson.id, title: lesson.title, summary: lesson.summary, content: lesson.content, durationMinutes: lesson.durationMinutes }} />
      </Card>
    </>
  )
}
