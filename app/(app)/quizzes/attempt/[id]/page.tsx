import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { attemptView, QuizError } from '@/lib/services/quiz'
import { PageHeader } from '@/components/ui'
import { QuizRunner } from '@/components/quiz/quiz-runner'

export const metadata: Metadata = { title: 'Quiz in progress' }

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id } = await params
  let view
  try {
    view = await attemptView(prisma, user.id, id)
  } catch (e) {
    if (e instanceof QuizError) notFound()
    throw e
  }
  if (view.attempt.submittedAt) redirect(`/quizzes/attempt/${id}/review`)
  return (
    <>
      <PageHeader eyebrow="Quiz" title={view.quiz.title} />
      <QuizRunner attemptId={id} questions={view.questions} startedAt={view.attempt.startedAt} timeLimitSeconds={view.quiz.timeLimitSeconds} />
    </>
  )
}
