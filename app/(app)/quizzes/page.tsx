import type { Metadata } from 'next'
import Link from 'next/link'
import { Clock, ListChecks, Trophy } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { Badge, Card, EmptyState, PageHeader, SectionTitle } from '@/components/ui'

export const metadata: Metadata = { title: 'Quizzes & Exams' }

export default async function QuizzesPage() {
  const user = await requireUser()
  const quizzes = await prisma.quiz.findMany({ where: { published: true }, orderBy: [{ kind: 'asc' }, { title: 'asc' }], include: { course: { select: { order: true } }, challengeDay: { select: { dayNumber: true } }, _count: { select: { questions: true } } } })
  const attempts = await prisma.quizAttempt.groupBy({ by: ['quizId'], where: { userId: user.id, submittedAt: { not: null } }, _max: { percent: true }, _count: true })
  const best = new Map(attempts.map((a) => [a.quizId, { percent: a._max.percent ?? 0, count: a._count }]))
  const exams = quizzes.filter((q) => q.kind === 'WEEKLY_ASSESSMENT' || q.kind === 'FINAL_EXAM').sort((a, b) => (a.challengeDay?.dayNumber ?? 0) - (b.challengeDay?.dayNumber ?? 0))
  const course = quizzes.filter((q) => q.kind === 'COURSE').sort((a, b) => (a.course?.order ?? 0) - (b.course?.order ?? 0))
  const daily = quizzes.filter((q) => q.kind === 'CHALLENGE_DAY').sort((a, b) => (a.challengeDay?.dayNumber ?? 0) - (b.challengeDay?.dayNumber ?? 0))

  const Row = ({ q }: { q: (typeof quizzes)[number] }) => {
    const b = best.get(q.id)
    return (
      <Link href={`/quizzes/${q.slug}`}>
        <Card className="flex h-full flex-col gap-2 p-4 transition hover:border-accent/50">
          <div className="text-sm font-medium">{q.title}</div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
            <span>{q.questionsPerAttempt ?? q._count.questions} questions</span>
            {q.timeLimitSeconds && (
              <span className="flex items-center gap-1">
                <Clock className="size-3" /> {Math.round(q.timeLimitSeconds / 60)} min
              </span>
            )}
            {b ? <Badge tone={b.percent >= q.passingScore ? 'ok' : 'warn'}>Best {b.percent}%</Badge> : <Badge>Not attempted</Badge>}
          </div>
        </Card>
      </Link>
    )
  }

  return (
    <>
      <PageHeader eyebrow="Test yourself" title="Quizzes & Exams" description="Every quiz is graded on the server and draws a fresh set of questions each attempt. You see the correct answers and explanations after submitting." />
      {!quizzes.length && <EmptyState title="No quizzes yet">Run npm run setup to load the question bank.</EmptyState>}
      {exams.length > 0 && (
        <section className="mb-10">
          <SectionTitle>
            <Trophy className="mr-2 inline size-4 text-signal" />
            Assessments and final exam
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{exams.map((q) => <Row key={q.id} q={q} />)}</div>
        </section>
      )}
      {course.length > 0 && (
        <section className="mb-10">
          <SectionTitle>
            <ListChecks className="mr-2 inline size-4 text-accent" />
            Course quizzes
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{course.map((q) => <Row key={q.id} q={q} />)}</div>
        </section>
      )}
      {daily.length > 0 && (
        <section>
          <SectionTitle>Daily challenge quizzes</SectionTitle>
          <p className="mb-3 text-sm text-dim">These open from the matching challenge day once it is unlocked.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{daily.map((q) => <Row key={q.id} q={q} />)}</div>
        </section>
      )}
    </>
  )
}
