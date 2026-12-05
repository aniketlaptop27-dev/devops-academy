import type { PrismaClient } from '@/lib/generated/prisma/client'
import { draw, grade, isOvertime, type GradableQuestion, type Response } from '@/lib/quiz/grade'
import { strings } from '@/lib/json'
import { recordActivity } from './progress'

type Db = PrismaClient

export class QuizError extends Error {}

/** Starts an attempt: draws questions server-side and stores the draw so grading uses exactly those. */
export async function startAttempt(db: Db, userId: string, quizId: string) {
  const quiz = await db.quiz.findUnique({ where: { id: quizId }, include: { questions: { select: { questionId: true }, orderBy: { order: 'asc' } } } })
  if (!quiz || !quiz.published) throw new QuizError('Quiz not found.')
  if (!quiz.questions.length) throw new QuizError('This quiz has no questions yet.')
  // Reuse an unfinished, still-valid attempt instead of letting users re-roll questions.
  const open = await db.quizAttempt.findFirst({ where: { userId, quizId, submittedAt: null }, orderBy: { startedAt: 'desc' } })
  if (open && !isOvertime(open.startedAt, quiz.timeLimitSeconds)) return open
  if (open) await submitAttempt(db, userId, open.id, {})
  const ids = draw(quiz.questions.map((q) => q.questionId), quiz.questionsPerAttempt, quiz.shuffle)
  return db.quizAttempt.create({ data: { userId, quizId, questionIds: ids } })
}

/** Questions for the attempt as the browser may see them: no correctness flags, no accepted answers. */
export async function attemptView(db: Db, userId: string, attemptId: string) {
  const attempt = await db.quizAttempt.findUnique({ where: { id: attemptId }, include: { quiz: true } })
  if (!attempt || attempt.userId !== userId) throw new QuizError('Attempt not found.')
  const ids = strings(attempt.questionIds)
  const questions = await db.question.findMany({ where: { id: { in: ids } }, include: { answers: { select: { id: true, text: true }, orderBy: { order: 'asc' } } } })
  const byId = new Map(questions.map((q) => [q.id, q]))
  return {
    attempt: { id: attempt.id, startedAt: attempt.startedAt.toISOString(), submittedAt: attempt.submittedAt?.toISOString() ?? null },
    quiz: { id: attempt.quiz.id, slug: attempt.quiz.slug, title: attempt.quiz.title, kind: attempt.quiz.kind, timeLimitSeconds: attempt.quiz.timeLimitSeconds, passingScore: attempt.quiz.passingScore },
    questions: ids
      .map((id) => byId.get(id))
      .filter((q) => q !== undefined)
      .map((q) => ({ id: q.id, type: q.type, prompt: q.prompt, codeSnippet: q.codeSnippet, codeLanguage: q.codeLanguage, topic: q.topic, difficulty: q.difficulty, answers: q.answers })),
  }
}

export async function submitAttempt(db: Db, userId: string, attemptId: string, responses: Record<string, Response>) {
  const attempt = await db.quizAttempt.findUnique({ where: { id: attemptId }, include: { quiz: true } })
  if (!attempt || attempt.userId !== userId) throw new QuizError('Attempt not found.')
  if (attempt.submittedAt) throw new QuizError('This attempt was already submitted.')
  const ids = strings(attempt.questionIds)
  const overtime = isOvertime(attempt.startedAt, attempt.quiz.timeLimitSeconds)
  const questions = await db.question.findMany({ where: { id: { in: ids } }, include: { answers: { select: { id: true, isCorrect: true } } } })
  const gradable: GradableQuestion[] = questions.map((q) => ({ id: q.id, type: q.type, points: q.points, acceptedAnswers: strings(q.acceptedAnswers), answers: q.answers }))
  // Only keep responses for questions in this draw; ignore anything else the client sent.
  const clean: Record<string, Response> = {}
  for (const id of ids) {
    const r = responses[id]
    if (typeof r === 'string') clean[id] = r.slice(0, 500)
    else if (Array.isArray(r)) clean[id] = r.filter((x): x is string => typeof x === 'string').slice(0, 20)
  }
  const result = grade(gradable, overtime ? {} : clean, attempt.quiz.passingScore)
  const now = new Date()
  const updated = await db.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      responses: clean,
      score: result.score,
      maxScore: result.maxScore,
      percent: result.percent,
      passed: result.passed,
      submittedAt: now,
      timeSpentSeconds: Math.round((now.getTime() - attempt.startedAt.getTime()) / 1000),
    },
  })
  await recordActivity(db, userId, 'QUIZ_SUBMITTED', `${attempt.quiz.title}: ${result.percent}%`, Math.min(60, Math.round((updated.timeSpentSeconds ?? 0) / 60)), attempt.quizId)
  return { attempt: updated, result, overtime }
}

/** Full review after submission: correct answers and explanations are only revealed now. */
export async function attemptReview(db: Db, userId: string, attemptId: string) {
  const attempt = await db.quizAttempt.findUnique({ where: { id: attemptId }, include: { quiz: true } })
  if (!attempt || attempt.userId !== userId || !attempt.submittedAt) throw new QuizError('Review is available after submitting.')
  const ids = strings(attempt.questionIds)
  const questions = await db.question.findMany({ where: { id: { in: ids } }, include: { answers: { orderBy: { order: 'asc' } } } })
  const byId = new Map(questions.map((q) => [q.id, q]))
  const responses = (attempt.responses ?? {}) as Record<string, Response>
  const gradable = (q: (typeof questions)[number]): GradableQuestion => ({ id: q.id, type: q.type, points: q.points, acceptedAnswers: strings(q.acceptedAnswers), answers: q.answers })
  const per = grade(questions.map(gradable), responses, 0).perQuestion
  return {
    attempt,
    items: ids
      .map((id) => byId.get(id))
      .filter((q) => q !== undefined)
      .map((q) => ({ question: q, accepted: strings(q.acceptedAnswers), response: responses[q.id], correct: per[q.id] ?? false })),
  }
}

export async function bestScore(db: Db, userId: string, quizId: string) {
  const best = await db.quizAttempt.findFirst({ where: { userId, quizId, submittedAt: { not: null } }, orderBy: { percent: 'desc' } })
  return best ? { percent: best.percent ?? 0, passed: Boolean(best.passed) } : null
}
