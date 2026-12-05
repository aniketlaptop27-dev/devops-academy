import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, Clock, ExternalLink, Sparkles } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { records } from '@/lib/json'
import { ButtonLink, Card, DifficultyBadge, SectionTitle } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { VideoPanel } from '@/components/learn/video-panel'
import { LessonCompleteButton } from '@/components/learn/lesson-complete'
import { BookmarkButton } from '@/components/learn/bookmark-button'
import { QuickNote } from '@/components/learn/quick-note'
import { markLessonViewed } from '@/lib/services/progress'

type Params = Promise<{ slug: string; lesson: string }>

async function load(slug: string, lessonSlug: string) {
  const course = await prisma.course.findUnique({
    where: { slug },
    include: { modules: { orderBy: { order: 'asc' }, include: { lessons: { where: { published: true }, orderBy: { order: 'asc' }, select: { id: true, slug: true, title: true } } } } },
  })
  if (!course?.published) return null
  const flat = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m.title })))
  const idx = flat.findIndex((l) => l.slug === lessonSlug)
  if (idx < 0) return null
  const lesson = await prisma.lesson.findUnique({ where: { id: flat[idx]!.id }, include: { videos: { orderBy: { order: 'asc' } } } })
  if (!lesson) return null
  return { course, lesson, module: flat[idx]!.module, prev: flat[idx - 1], next: flat[idx + 1], index: idx, total: flat.length }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await params
  const l = await prisma.lesson.findFirst({ where: { slug: p.lesson, module: { course: { slug: p.slug } } }, select: { title: true } })
  return { title: l?.title ?? 'Lesson' }
}

export default async function LessonPage({ params }: { params: Params }) {
  const user = await requireUser()
  const p = await params
  const data = await load(p.slug, p.lesson)
  if (!data) notFound()
  const { course, lesson, prev, next } = data
  await markLessonViewed(prisma, user.id, lesson.id, course.id)
  const [progress, bookmark] = await Promise.all([
    prisma.lessonProgress.findUnique({ where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } } }),
    prisma.bookmark.findUnique({ where: { userId_targetType_targetId: { userId: user.id, targetType: 'LESSON', targetId: lesson.id } } }),
  ])
  const terms = records<{ term: string; definition: string }>(lesson.keyTerms)
  const resources = records<{ title: string; url: string }>(lesson.resources)

  return (
    <article className="mx-auto max-w-3xl">
      <nav className="mb-6 flex items-center gap-2 text-sm text-dim">
        <Link href={`/courses/${course.slug}`} className="hover:text-ink">
          {course.title}
        </Link>
        <span className="text-faint">/</span>
        <span className="truncate">{data.module}</span>
      </nav>
      <header className="mb-8">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-faint">
          <span>
            Lesson {data.index + 1} of {data.total}
          </span>
          <DifficultyBadge value={lesson.difficulty} />
          <span className="flex items-center gap-1">
            <Clock className="size-3" /> {lesson.durationMinutes} min
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{lesson.title}</h1>
        {lesson.summary && <p className="mt-3 text-lg text-dim">{lesson.summary}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <BookmarkButton targetType="LESSON" targetId={lesson.id} initial={Boolean(bookmark)} />
          <ButtonLink href={`/mentor?lesson=${lesson.id}`} variant="secondary" size="sm">
            <Sparkles className="size-4" /> Ask the AI mentor about this lesson
          </ButtonLink>
        </div>
      </header>

      <section className="mb-10">
        <VideoPanel videos={lesson.videos} />
      </section>

      <Markdown>{lesson.content}</Markdown>

      {terms.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Key terms</SectionTitle>
          <dl className="grid gap-3 sm:grid-cols-2">
            {terms.map((t) => (
              <Card key={t.term} className="p-4">
                <dt className="font-mono text-sm font-medium text-accent">{t.term}</dt>
                <dd className="mt-1 text-sm text-dim">{t.definition}</dd>
              </Card>
            ))}
          </dl>
        </section>
      )}

      {resources.length > 0 && (
        <section className="mt-10">
          <SectionTitle>Official documentation</SectionTitle>
          <ul className="flex flex-col gap-2">
            {resources.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-accent hover:underline">
                  <ExternalLink className="size-3.5" /> {r.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <QuickNote courseId={course.id} lessonId={lesson.id} lessonTitle={lesson.title} />
      </section>

      <footer className="mt-12 flex flex-col gap-6 border-t border-line pt-8">
        <LessonCompleteButton lessonId={lesson.id} initial={progress?.status === 'COMPLETED'} />
        <div className="flex flex-col justify-between gap-3 sm:flex-row">
          {prev ? (
            <ButtonLink href={`/courses/${course.slug}/${prev.slug}`} variant="ghost" className="justify-start">
              <ArrowLeft className="size-4" /> <span className="truncate">{prev.title}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink href={`/courses/${course.slug}/${next.slug}`} variant="secondary" className="justify-end">
              <span className="truncate">{next.title}</span> <ArrowRight className="size-4" />
            </ButtonLink>
          ) : (
            <ButtonLink href={`/courses/${course.slug}`} variant="secondary">
              Back to course overview
            </ButtonLink>
          )}
        </div>
      </footer>
    </article>
  )
}
