import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { beginQuiz } from '@/lib/actions/quiz'
import { Badge, Button, Callout, Card, PageHeader } from '@/components/ui'

export const metadata: Metadata = { title: 'Quiz' }

export default async function QuizStart({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser()
  const { error } = await searchParams
  const quiz = await prisma.quiz.findUnique({ where: { slug: (await params).slug }, include: { course: true, challengeDay: true, _count: { select: { questions: true } } } })
  if (!quiz || !quiz.published) notFound()
  const attempts = await prisma.quizAttempt.findMany({ where: { userId: user.id, quizId: quiz.id, submittedAt: { not: null } }, orderBy: { submittedAt: 'desc' }, take: 10 })
  const open = await prisma.quizAttempt.findFirst({ where: { userId: user.id, quizId: quiz.id, submittedAt: null } })
  const back = quiz.challengeDay ? { href: `/challenge/day/${quiz.challengeDay.dayNumber}`, label: `Day ${quiz.challengeDay.dayNumber}` } : quiz.course ? { href: `/courses/${quiz.course.slug}`, label: quiz.course.title } : { href: '/quizzes', label: 'Quizzes' }
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow={<Link href={back.href} className="hover:text-ink">{back.label}</Link>} title={quiz.title} description={quiz.description ?? undefined} />
      {error && <Callout tone="bad" className="mb-6">{error}</Callout>}
      <Card className="p-6">
        <dl className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-faint">Questions</dt>
            <dd className="mt-1 font-medium">{quiz.questionsPerAttempt ?? quiz._count.questions}</dd>
          </div>
          <div>
            <dt className="text-faint">Time limit</dt>
            <dd className="mt-1 font-medium">{quiz.timeLimitSeconds ? `${Math.round(quiz.timeLimitSeconds / 60)} minutes` : 'Untimed'}</dd>
          </div>
          <div>
            <dt className="text-faint">Pass mark</dt>
            <dd className="mt-1 font-medium">{quiz.passingScore}%</dd>
          </div>
        </dl>
        <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-dim">
          <li>Questions are drawn from a bank of {quiz._count.questions}, so each attempt is different.</li>
          {quiz.timeLimitSeconds && <li>The timer starts when you begin and keeps running if you leave the page. Answers submitted after time is up score zero.</li>}
          <li>You can retake as many times as you like; your best score counts.</li>
        </ul>
        <form action={beginQuiz.bind(null, quiz.id)} className="mt-6">
          <Button type="submit">{open ? 'Resume attempt' : attempts.length ? 'Start a new attempt' : 'Start quiz'}</Button>
        </form>
      </Card>
      {attempts.length > 0 && (
        <Card className="mt-6 divide-y divide-line">
          <div className="px-5 py-3 text-sm font-medium">Previous attempts</div>
          {attempts.map((a) => (
            <Link key={a.id} href={`/quizzes/attempt/${a.id}/review`} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-surface-2/50">
              <span className="text-dim">{a.submittedAt!.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              <Badge tone={a.passed ? 'ok' : 'bad'}>
                {a.percent}% · {a.passed ? 'passed' : 'not passed'}
              </Badge>
            </Link>
          ))}
        </Card>
      )}
    </div>
  )
}
