import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CheckCircle2, Circle, Clock, FlaskConical, ListChecks, PlayCircle } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { Badge, ButtonLink, Card, DifficultyBadge, EmptyState, PageHeader, Progress, SectionTitle } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { bestScore } from '@/lib/services/quiz'

async function load(slug: string) {
  return prisma.course.findUnique({
    where: { slug },
    include: {
      modules: { orderBy: { order: 'asc' }, include: { lessons: { where: { published: true }, orderBy: { order: 'asc' } } } },
      quizzes: { where: { published: true, kind: 'COURSE' } },
      labs: { where: { published: true } },
    },
  })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await prisma.course.findUnique({ where: { slug: (await params).slug }, select: { title: true } })
  return { title: c?.title ?? 'Course' }
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser()
  const course = await load((await params).slug)
  if (!course || !course.published) notFound()
  const lessons = course.modules.flatMap((m) => m.lessons)
  const progress = await prisma.lessonProgress.findMany({ where: { userId: user.id, lessonId: { in: lessons.map((l) => l.id) } } })
  const status = new Map(progress.map((p) => [p.lessonId, p.status]))
  const completed = lessons.filter((l) => status.get(l.id) === 'COMPLETED').length
  const pct = lessons.length ? Math.round((completed / lessons.length) * 100) : 0
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } }, include: { lastLesson: true } })
  const next = lessons.find((l) => status.get(l.id) !== 'COMPLETED') ?? lessons[0]
  const resume = enrollment?.lastLesson && status.get(enrollment.lastLesson.id) !== 'COMPLETED' ? enrollment.lastLesson : next
  const quiz = course.quizzes[0]
  const best = quiz ? await bestScore(prisma, user.id, quiz.id) : null

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/courses" className="hover:text-ink">Course Library</Link>}
        title={course.title}
        description={course.summary}
        actions={
          resume && (
            <ButtonLink href={`/courses/${course.slug}/${resume.slug}`}>
              <PlayCircle className="size-4" /> {completed ? (pct === 100 ? 'Review course' : 'Continue') : 'Start course'}
            </ButtonLink>
          )
        }
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <Card className="mb-8 p-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-dim">
                {completed} of {lessons.length} lessons complete
              </span>
              <span className="font-medium tabular-nums">{pct}%</span>
            </div>
            <Progress value={pct} />
          </Card>

          <SectionTitle>About this course</SectionTitle>
          <Markdown className="mb-8">{course.description}</Markdown>

          <SectionTitle>Lessons</SectionTitle>
          {!lessons.length && <EmptyState title="Lessons are planned">The written lessons for this course have not been published yet. Topics are listed on the right.</EmptyState>}
          <div className="flex flex-col gap-6">
            {course.modules.map((m, mi) => (
              <div key={m.id}>
                <div className="mb-2 text-sm font-medium">
                  <span className="mr-2 font-mono text-faint">Module {mi + 1}</span>
                  {m.title}
                </div>
                <Card className="divide-y divide-line">
                  {m.lessons.map((l) => {
                    const s = status.get(l.id)
                    return (
                      <Link key={l.id} href={`/courses/${course.slug}/${l.slug}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-surface-2/50">
                        {s === 'COMPLETED' ? <CheckCircle2 className="size-4 shrink-0 text-ok" /> : <Circle className={`size-4 shrink-0 ${s ? 'text-accent' : 'text-faint'}`} />}
                        <span className="min-w-0 flex-1 truncate">{l.title}</span>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-faint">
                          <Clock className="size-3" /> {l.durationMinutes} min
                        </span>
                      </Link>
                    )
                  })}
                </Card>
              </div>
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <Card className="p-5 text-sm">
            <div className="mb-3 flex items-center gap-2">
              <DifficultyBadge value={course.difficulty} />
              <Badge>
                <Clock className="size-3" /> ~{course.estimatedHours} hours
              </Badge>
            </div>
            <div className="mb-1 font-medium">You will learn to</div>
            <ul className="mb-4 list-disc space-y-1 pl-4 text-dim">
              {strings(course.objectives).map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            <div className="mb-1 font-medium">Prerequisites</div>
            <p className="mb-4 text-dim">{strings(course.prerequisites).join(', ') || 'None — start here.'}</p>
            <div className="mb-1 font-medium">Tools</div>
            <div className="flex flex-wrap gap-1">
              {strings(course.tools).map((t) => (
                <span key={t} className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-dim">
                  {t}
                </span>
              ))}
            </div>
          </Card>
          {quiz && (
            <Card className="p-5 text-sm">
              <div className="mb-1 flex items-center gap-2 font-medium">
                <ListChecks className="size-4 text-accent" /> Course quiz
              </div>
              <p className="mb-3 text-dim">{best ? `Best score ${best.percent}% · ${best.passed ? 'passed' : 'not passed yet'}` : `${quiz.questionsPerAttempt ?? 10} questions · pass mark ${quiz.passingScore}%`}</p>
              <ButtonLink href={`/quizzes/${quiz.slug}`} variant="secondary" size="sm">
                {best ? 'Retake quiz' : 'Take the quiz'}
              </ButtonLink>
            </Card>
          )}
          {course.labs.map((lab) => (
            <Card key={lab.id} className="p-5 text-sm">
              <div className="mb-1 flex items-center gap-2 font-medium">
                <FlaskConical className="size-4 text-accent" /> Lab {lab.number}
              </div>
              <p className="mb-3 text-dim">{lab.title}</p>
              <ButtonLink href={`/labs/${lab.slug}`} variant="secondary" size="sm">
                Open lab
              </ButtonLink>
            </Card>
          ))}
          <Card className="p-5 text-sm">
            <div className="mb-2 font-medium">Topics</div>
            <ul className="space-y-1 text-dim">
              {strings(course.topics).map((t) => (
                <li key={t}>· {t}</li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </>
  )
}
