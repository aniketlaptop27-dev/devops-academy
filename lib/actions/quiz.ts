'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { QuizError, startAttempt, submitAttempt } from '@/lib/services/quiz'
import { recheckDay } from '@/lib/services/challenge'
import { assertDayOpen, ChallengeError } from '@/lib/services/challenge'

export async function beginQuiz(quizId: string) {
  const user = await requireUser()
  const quiz = await prisma.quiz.findUnique({ where: { id: z.string().max(64).parse(quizId) }, include: { challengeDay: true } })
  if (!quiz) redirect('/quizzes')
  if (quiz.challengeDay) {
    try {
      await assertDayOpen(prisma, user.id, quiz.challengeDay.dayNumber)
    } catch (e) {
      if (e instanceof ChallengeError) redirect(`/challenge/day/${quiz.challengeDay.dayNumber}?error=${encodeURIComponent(e.message)}`)
      throw e
    }
  }
  let attemptId: string
  try {
    attemptId = (await startAttempt(prisma, user.id, quiz.id)).id
  } catch (e) {
    if (e instanceof QuizError) redirect(`/quizzes/${quiz.slug}?error=${encodeURIComponent(e.message)}`)
    throw e
  }
  redirect(`/quizzes/attempt/${attemptId}`)
}

const responses = z.record(z.string().max(64), z.union([z.string().max(500), z.array(z.string().max(64)).max(20)]))
export async function finishQuiz(attemptId: string, raw: unknown): Promise<{ ok: false; error: string } | never> {
  const user = await requireUser()
  const parsed = responses.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'Your answers could not be read. Please try again.' }
  try {
    const { attempt } = await submitAttempt(prisma, user.id, attemptId, parsed.data)
    const quiz = await prisma.quiz.findUnique({ where: { id: attempt.quizId } })
    if (quiz?.challengeDayId && attempt.passed) await recheckDay(prisma, user.id, quiz.challengeDayId)
    revalidatePath('/quizzes')
    revalidatePath('/challenge', 'layout')
  } catch (e) {
    if (e instanceof QuizError) return { ok: false, error: e.message }
    throw e
  }
  redirect(`/quizzes/attempt/${attemptId}/review`)
}
