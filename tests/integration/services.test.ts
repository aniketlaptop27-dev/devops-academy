import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDatabase } from '../helpers/test-db'
import { loadContent } from '@/lib/content/load'
import { seedContent } from '@/lib/database/seed-content'
import { attemptView, startAttempt, submitAttempt, attemptReview, QuizError } from '@/lib/services/quiz'
import * as challenge from '@/lib/services/challenge'
import { setLessonComplete, evaluateAchievements } from '@/lib/services/progress'
import { checkExercise } from '@/lib/services/playground'
import { strings } from '@/lib/json'
import type { PrismaClient } from '@/lib/generated/prisma/client'

let prisma: PrismaClient
let close: () => Promise<void>
let userId: string

beforeAll(async () => {
  const db = await createTestDatabase()
  prisma = db.prisma
  close = db.close
  await seedContent(prisma, loadContent())
  userId = (await prisma.user.create({ data: { name: 'Ada Learner', email: 'ada@example.com' } })).id
}, 120_000)
afterAll(async () => close?.())

async function correctResponses(attemptId: string) {
  const view = await attemptView(prisma, userId, attemptId)
  const out: Record<string, string | string[]> = {}
  for (const q of view.questions) {
    const full = await prisma.question.findUniqueOrThrow({ where: { id: q.id }, include: { answers: true } })
    if (full.type === 'FILL_BLANK' || full.type === 'COMMAND') out[q.id] = strings(full.acceptedAnswers)[0]!
    else if (full.type === 'MULTI_SELECT') out[q.id] = full.answers.filter((a) => a.isCorrect).map((a) => a.id)
    else out[q.id] = full.answers.find((a) => a.isCorrect)!.id
  }
  return { view, out }
}

describe('quiz service', () => {
  it('never sends correctness flags or accepted answers to the browser', async () => {
    const quiz = await prisma.quiz.findUniqueOrThrow({ where: { slug: 'course-linux-fundamentals' } })
    const attempt = await startAttempt(prisma, userId, quiz.id)
    const view = await attemptView(prisma, userId, attempt.id)
    expect(view.questions).toHaveLength(10)
    const json = JSON.stringify(view)
    expect(json).not.toContain('isCorrect')
    expect(json).not.toContain('acceptedAnswers')
    expect(json).not.toContain('explanation')
  })

  it('reuses an open attempt instead of re-rolling questions', async () => {
    const quiz = await prisma.quiz.findUniqueOrThrow({ where: { slug: 'course-linux-fundamentals' } })
    const a = await startAttempt(prisma, userId, quiz.id)
    const b = await startAttempt(prisma, userId, quiz.id)
    expect(b.id).toBe(a.id)
  })

  it('grades a perfect submission at 100% and blocks resubmission', async () => {
    const quiz = await prisma.quiz.findUniqueOrThrow({ where: { slug: 'course-linux-fundamentals' } })
    const attempt = await startAttempt(prisma, userId, quiz.id)
    const { out } = await correctResponses(attempt.id)
    const { result } = await submitAttempt(prisma, userId, attempt.id, out)
    expect(result.percent).toBe(100)
    expect(result.passed).toBe(true)
    await expect(submitAttempt(prisma, userId, attempt.id, out)).rejects.toBeInstanceOf(QuizError)
    const review = await attemptReview(prisma, userId, attempt.id)
    expect(review.items.every((i) => i.correct)).toBe(true)
  })

  it('ignores answers for questions that were not drawn', async () => {
    const quiz = await prisma.quiz.findUniqueOrThrow({ where: { slug: 'course-git-and-github' } })
    const attempt = await startAttempt(prisma, userId, quiz.id)
    const { result } = await submitAttempt(prisma, userId, attempt.id, { 'not-a-question': 'x' })
    expect(result.score).toBe(0)
  })

  it('refuses other users’ attempts', async () => {
    const other = await prisma.user.create({ data: { name: 'Eve', email: 'eve@example.com' } })
    const quiz = await prisma.quiz.findUniqueOrThrow({ where: { slug: 'course-ci-cd' } })
    const attempt = await startAttempt(prisma, userId, quiz.id)
    await expect(attemptView(prisma, other.id, attempt.id)).rejects.toBeInstanceOf(QuizError)
    await expect(submitAttempt(prisma, other.id, attempt.id, {})).rejects.toBeInstanceOf(QuizError)
  })

  it('links assessments, not daily quizzes, to assessment days', async () => {
    const day7 = await prisma.challengeDay.findUniqueOrThrow({ where: { dayNumber: 7 }, include: { quizzes: { where: { published: true } } } })
    expect(day7.quizzes.map((q) => q.slug)).toEqual(['week-1-assessment'])
    const day30 = await prisma.challengeDay.findUniqueOrThrow({ where: { dayNumber: 30 }, include: { quizzes: { where: { published: true } } } })
    expect(day30.quizzes.map((q) => q.slug)).toEqual(['final-exam'])
  })
})

describe('challenge service', () => {
  it('enforces sequential access and completes a day only after checklist + quiz', async () => {
    await challenge.start(prisma, userId, 'SEQUENTIAL')
    await expect(challenge.assertDayOpen(prisma, userId, 2)).rejects.toThrow(/Day 1 first/)
    const day1 = await prisma.challengeDay.findUniqueOrThrow({ where: { dayNumber: 1 } })
    const all = strings(day1.checklist).map((_, i) => i)
    const before = await challenge.updateChecklist(prisma, userId, 1, all)
    expect(before.complete).toBe(false) // quiz not passed yet
    const quiz = await prisma.quiz.findUniqueOrThrow({ where: { slug: 'day-1' } })
    const attempt = await startAttempt(prisma, userId, quiz.id)
    const { out } = await correctResponses(attempt.id)
    await submitAttempt(prisma, userId, attempt.id, out)
    await challenge.recheckDay(prisma, userId, day1.id)
    const enrollment = await challenge.getEnrollment(prisma, userId)
    expect(enrollment?.progress.find((p) => p.challengeDayId === day1.id)?.status).toBe('COMPLETED')
    expect(enrollment?.currentDay).toBe(2)
    await expect(challenge.assertDayOpen(prisma, userId, 2)).resolves.toBeTruthy()
  })

  it('pauses, resumes and restarts', async () => {
    await challenge.pause(prisma, userId)
    await expect(challenge.assertDayOpen(prisma, userId, 1)).rejects.toThrow(/paused/)
    await challenge.resume(prisma, userId)
    const restarted = await challenge.restart(prisma, userId)
    expect(restarted.attempt).toBe(2)
    expect(await prisma.challengeProgress.count({ where: { enrollmentId: restarted.id } })).toBe(0)
  })
})

describe('progress, certificates and achievements', () => {
  it('issues one course certificate and the matching badge when every lesson is complete', async () => {
    const course = await prisma.course.findUniqueOrThrow({ where: { slug: 'linux-fundamentals' }, include: { modules: { include: { lessons: true } } } })
    for (const l of course.modules.flatMap((m) => m.lessons)) await setLessonComplete(prisma, userId, l.id, true)
    const certs = await prisma.certificate.findMany({ where: { userId, courseId: course.id } })
    expect(certs).toHaveLength(1)
    expect(certs[0]!.serial).toMatch(/^DA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/)
    const badges = await prisma.userAchievement.findMany({ where: { userId }, include: { achievement: true } })
    expect(badges.map((b) => b.achievement.slug)).toContain('linux-beginner')
    await evaluateAchievements(prisma, userId)
    expect(await prisma.userAchievement.count({ where: { userId } })).toBe(badges.length) // idempotent
  })
})

describe('playground service', () => {
  it('validates on the server by replaying commands, and records attempts', async () => {
    const ex = await prisma.playgroundExercise.findUniqueOrThrow({ where: { slug: 'linux-navigate' } })
    const fail = await checkExercise(prisma, userId, ex.id, ['mkdir devops-practice'])
    expect(fail.passed).toBe(false)
    const pass = await checkExercise(prisma, userId, ex.id, ['mkdir devops-practice', 'cd devops-practice', 'pwd'])
    expect(pass.passed).toBe(true)
    expect(await prisma.playgroundAttempt.count({ where: { userId, exerciseId: ex.id } })).toBe(2)
  })
})
