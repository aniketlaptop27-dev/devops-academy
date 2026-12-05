import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDatabase, expectRejected } from '../helpers/test-db'
import { loadContent } from '@/lib/content/load'
import { seedContent } from '@/lib/database/seed-content'
import { checkHealth } from '@/lib/system/health'
import { strings } from '@/lib/json'
import type { PrismaClient } from '@/lib/generated/prisma/client'

let prisma: PrismaClient
let close: () => Promise<void>
const content = loadContent()

beforeAll(async () => {
  const db = await createTestDatabase()
  prisma = db.prisma
  close = db.close
})
afterAll(async () => close?.())

describe('migrations + seed', () => {
  it('loads every piece of authored content', async () => {
    const s = await seedContent(prisma, content)
    expect(s.courses).toBe(15)
    expect(s.challengeDays).toBe(30)
    expect(s.achievements).toBe(10)
    expect(s.lessons).toBe(content.lessons.flatMap((f) => f.modules.flatMap((m) => m.lessons)).length)
    expect(s.questions).toBe(content.quizzes.reduce((n, q) => n + q.questions.length, 0))
    expect(s.publishedDays).toBe(content.dayContent.length)
    expect(s.labs).toBe(content.labs.length)
    expect(s.projects).toBe(content.projects.length)
  })

  it('is idempotent: seeding twice changes no counts', async () => {
    const first = await seedContent(prisma, content)
    const second = await seedContent(prisma, content)
    expect(second).toEqual(first)
  })

  it('stores list fields as JSON and keeps curriculum order', async () => {
    const first = await prisma.course.findFirstOrThrow({ orderBy: { order: 'asc' } })
    expect(first.slug).toBe('devops-fundamentals')
    const linux = await prisma.course.findUniqueOrThrow({ where: { slug: 'linux-fundamentals' } })
    expect(strings(linux.topics)).toContain('Permissions')
    expect(strings(linux.tools)).toContain('SSH')
  })
})

describe('integrity rules', () => {
  it('allows a user to enrol in a course only once', async () => {
    const user = await prisma.user.create({ data: { name: 'Test Learner', email: 'learner@example.com' } })
    const course = await prisma.course.findFirstOrThrow()
    await prisma.courseEnrollment.create({ data: { userId: user.id, courseId: course.id } })
    await expectRejected(prisma.courseEnrollment.create({ data: { userId: user.id, courseId: course.id } }))
  })

  it('gives each user at most one 30-day challenge enrolment', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'learner@example.com' } })
    await prisma.challengeEnrollment.create({ data: { userId: user.id } })
    await expectRejected(prisma.challengeEnrollment.create({ data: { userId: user.id } }))
  })

  it('defaults new users to the student role', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'learner@example.com' } })
    expect(user.role).toBe('student')
  })

  it('deletes a user’s personal data when the user is deleted (cascade)', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'learner@example.com' } })
    await prisma.personalNote.create({ data: { userId: user.id, title: 'ls flags', body: 'ls -la shows hidden files' } })
    await prisma.user.delete({ where: { id: user.id } })
    expect(await prisma.personalNote.count()).toBe(0)
    expect(await prisma.courseEnrollment.count()).toBe(0)
    expect(await prisma.challengeEnrollment.count()).toBe(0)
  })
})

describe('health check', () => {
  it('reports the database as up with content counts', async () => {
    const report = await checkHealth(prisma)
    expect(report.status).toBe('ok')
    expect(report.content?.courses).toBe(15)
  })
})
