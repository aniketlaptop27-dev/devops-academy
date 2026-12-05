import type { PrismaClient } from '@/lib/generated/prisma/client'
import type { ActivityType } from '@/lib/generated/prisma/enums'
import { meets, type Criteria } from '@/lib/progress/achievements'
import { randomBytes } from 'node:crypto'

type Db = PrismaClient

export async function recordActivity(db: Db, userId: string, type: ActivityType, label: string, minutes = 0, refId?: string) {
  await db.studyActivity.create({ data: { userId, type, label, minutes, refId } })
}

/** Course progress = completed published lessons / published lessons. */
export async function courseProgress(db: Db, userId: string, courseId: string) {
  const lessons = await db.lesson.findMany({ where: { module: { courseId }, published: true }, select: { id: true } })
  const done = await db.lessonProgress.count({ where: { userId, status: 'COMPLETED', lessonId: { in: lessons.map((l) => l.id) } } })
  return { done, total: lessons.length, percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0 }
}

export async function enroll(db: Db, userId: string, courseId: string) {
  return db.courseEnrollment.upsert({ where: { userId_courseId: { userId, courseId } }, create: { userId, courseId }, update: {} })
}

export async function setLessonComplete(db: Db, userId: string, lessonId: string, complete: boolean) {
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { module: { include: { course: true } } } })
  const course = lesson.module.course
  await enroll(db, userId, course.id)
  const existing = await db.lessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } })
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, status: complete ? 'COMPLETED' : 'IN_PROGRESS', completedAt: complete ? new Date() : null },
    update: { status: complete ? 'COMPLETED' : 'IN_PROGRESS', completedAt: complete ? new Date() : null, lastViewedAt: new Date() },
  })
  if (complete && existing?.status !== 'COMPLETED') {
    await recordActivity(db, userId, 'LESSON_COMPLETED', `Completed “${lesson.title}”`, lesson.durationMinutes, lessonId)
  }
  const p = await courseProgress(db, userId, course.id)
  const nowComplete = p.total > 0 && p.done === p.total
  await db.courseEnrollment.update({
    where: { userId_courseId: { userId, courseId: course.id } },
    data: { lastLessonId: lessonId, completedAt: nowComplete ? new Date() : null },
  })
  if (nowComplete) await issueCertificate(db, userId, 'COURSE', `${course.title} — Course Completion`, course.id)
  await evaluateAchievements(db, userId)
  return p
}

export async function markLessonViewed(db: Db, userId: string, lessonId: string, courseId: string) {
  await enroll(db, userId, courseId)
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId },
    update: { lastViewedAt: new Date() },
  })
  await db.courseEnrollment.update({ where: { userId_courseId: { userId, courseId } }, data: { lastLessonId: lessonId } })
}

export function newSerial(): string {
  return 'DA-' + randomBytes(6).toString('hex').toUpperCase().match(/.{4}/g)!.join('-')
}

/** Idempotent: one certificate per user per course, and one for the challenge. */
export async function issueCertificate(db: Db, userId: string, kind: 'COURSE' | 'CHALLENGE', title: string, courseId?: string) {
  const existing = await db.certificate.findFirst({ where: { userId, kind, courseId: courseId ?? null } })
  if (existing) return existing
  return db.certificate.create({ data: { userId, kind, title, courseId, serial: newSerial() } })
}

export async function evaluateAchievements(db: Db, userId: string): Promise<string[]> {
  const [enrollments, projects, challenge, all, owned] = await Promise.all([
    db.courseEnrollment.findMany({ where: { userId, completedAt: { not: null } }, include: { course: { select: { slug: true } } } }),
    db.projectCompletion.count({ where: { userId } }),
    db.challengeEnrollment.findUnique({ where: { userId } }),
    db.achievement.findMany(),
    db.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
  ])
  const facts = {
    completedCourses: new Set(enrollments.map((e) => e.course.slug)),
    projectsCompleted: projects,
    challengeCompleted: challenge?.status === 'COMPLETED',
  }
  const have = new Set(owned.map((o) => o.achievementId))
  const earned: string[] = []
  for (const a of all) {
    if (have.has(a.id) || !meets(a.criteria as Criteria, facts)) continue
    await db.userAchievement.create({ data: { userId, achievementId: a.id } })
    await recordActivity(db, userId, 'ACHIEVEMENT_EARNED', `Earned “${a.title}”`, 0, a.id)
    earned.push(a.title)
  }
  return earned
}
