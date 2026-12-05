import type { PrismaClient } from '@/lib/generated/prisma/client'
import { dayAccess, isDayComplete, type DayState, type Mode } from '@/lib/challenge/rules'
import { numbers, strings } from '@/lib/json'
import { evaluateAchievements, issueCertificate, recordActivity } from './progress'

type Db = PrismaClient

export class ChallengeError extends Error {}

export async function getEnrollment(db: Db, userId: string) {
  return db.challengeEnrollment.findUnique({ where: { userId }, include: { progress: true } })
}

export async function dayStates(db: Db, userId: string): Promise<DayState[]> {
  const [days, enrollment] = await Promise.all([db.challengeDay.findMany({ orderBy: { dayNumber: 'asc' }, select: { id: true, dayNumber: true, published: true } }), getEnrollment(db, userId)])
  const done = new Set(enrollment?.progress.filter((p) => p.status === 'COMPLETED').map((p) => p.challengeDayId) ?? [])
  return days.map((d) => ({ dayNumber: d.dayNumber, published: d.published, completed: done.has(d.id) }))
}

export async function start(db: Db, userId: string, mode: Mode) {
  const existing = await getEnrollment(db, userId)
  if (existing) return existing
  return db.challengeEnrollment.create({ data: { userId, mode }, include: { progress: true } })
}

export async function setMode(db: Db, userId: string, mode: Mode) {
  return db.challengeEnrollment.update({ where: { userId }, data: { mode } })
}

export async function pause(db: Db, userId: string) {
  return db.challengeEnrollment.update({ where: { userId }, data: { status: 'PAUSED', pausedAt: new Date() } })
}

export async function resume(db: Db, userId: string) {
  const e = await db.challengeEnrollment.findUniqueOrThrow({ where: { userId } })
  return db.challengeEnrollment.update({ where: { userId }, data: { status: e.completedAt ? 'COMPLETED' : 'ACTIVE', pausedAt: null } })
}

/** Restart clears day progress and bumps the attempt counter. Certificates already earned are kept. */
export async function restart(db: Db, userId: string) {
  const e = await db.challengeEnrollment.findUniqueOrThrow({ where: { userId } })
  await db.challengeProgress.deleteMany({ where: { enrollmentId: e.id } })
  return db.challengeEnrollment.update({ where: { userId }, data: { status: 'ACTIVE', attempt: e.attempt + 1, currentDay: 1, startedAt: new Date(), pausedAt: null, completedAt: null } })
}

export async function assertDayOpen(db: Db, userId: string, dayNumber: number) {
  const e = await getEnrollment(db, userId)
  if (!e) throw new ChallengeError('Start the challenge first.')
  const access = dayAccess(dayNumber, e.mode, await dayStates(db, userId), e.status)
  if (!access.open) throw new ChallengeError(access.reason)
  return e
}

async function dayQuizPassed(db: Db, userId: string, dayId: string) {
  const quizzes = await db.quiz.findMany({ where: { challengeDayId: dayId, published: true }, select: { id: true } })
  if (!quizzes.length) return { hasQuiz: false, passed: false, best: null as number | null }
  const best = await db.quizAttempt.findFirst({ where: { userId, quizId: { in: quizzes.map((q) => q.id) }, submittedAt: { not: null } }, orderBy: { percent: 'desc' } })
  return { hasQuiz: true, passed: Boolean(best?.passed), best: best?.percent ?? null }
}

/** Saves the ticked checklist items and completes the day if all requirements are met. */
export async function updateChecklist(db: Db, userId: string, dayNumber: number, done: number[]) {
  const e = await assertDayOpen(db, userId, dayNumber)
  const day = await db.challengeDay.findUniqueOrThrow({ where: { dayNumber } })
  const length = strings(day.checklist).length
  const clean = [...new Set(done.filter((i) => Number.isInteger(i) && i >= 0 && i < length))].sort((a, b) => a - b)
  const quiz = await dayQuizPassed(db, userId, day.id)
  const complete = isDayComplete(length, clean, quiz.hasQuiz, quiz.passed)
  const before = await db.challengeProgress.findUnique({ where: { enrollmentId_challengeDayId: { enrollmentId: e.id, challengeDayId: day.id } } })
  await db.challengeProgress.upsert({
    where: { enrollmentId_challengeDayId: { enrollmentId: e.id, challengeDayId: day.id } },
    create: { enrollmentId: e.id, challengeDayId: day.id, checklistDone: clean, quizScore: quiz.best, status: complete ? 'COMPLETED' : 'IN_PROGRESS', completedAt: complete ? new Date() : null },
    update: { checklistDone: clean, quizScore: quiz.best, status: complete ? 'COMPLETED' : before?.status === 'COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS', completedAt: complete ? (before?.completedAt ?? new Date()) : before?.completedAt },
  })
  if (complete && before?.status !== 'COMPLETED') {
    await recordActivity(db, userId, 'CHALLENGE_DAY_COMPLETED', `Completed Day ${dayNumber}: ${day.title}`, day.estimatedMinutes, day.id)
    await afterDayCompleted(db, userId)
  }
  return { complete, quizPassed: quiz.passed, hasQuiz: quiz.hasQuiz }
}

/** Re-checks a day after its quiz is passed (the checklist may already be complete). */
export async function recheckDay(db: Db, userId: string, dayId: string) {
  const e = await getEnrollment(db, userId)
  const day = await db.challengeDay.findUnique({ where: { id: dayId } })
  if (!e || !day) return
  const p = e.progress.find((x) => x.challengeDayId === dayId)
  await updateChecklist(db, userId, day.dayNumber, numbers(p?.checklistDone ?? [])).catch(() => undefined)
}

async function afterDayCompleted(db: Db, userId: string) {
  const states = await dayStates(db, userId)
  const next = states.find((d) => !d.completed)
  const allDone = states.length === 30 && states.every((d) => d.completed)
  await db.challengeEnrollment.update({ where: { userId }, data: { currentDay: next?.dayNumber ?? 30, ...(allDone ? { status: 'COMPLETED', completedAt: new Date() } : {}) } })
  if (allDone) await issueCertificate(db, userId, 'CHALLENGE', '30-Day DevOps Challenge — Completion')
  await evaluateAchievements(db, userId)
}
