import type { PrismaClient } from '@/lib/generated/prisma/client'

export interface HealthReport {
  status: 'ok' | 'degraded'
  database: { status: 'up' | 'down'; latencyMs: number | null; error?: string }
  content: { courses: number; challengeDays: number; achievements: number } | null
  timestamp: string
}

/** Checks the database and how much content is loaded. Never throws. */
export async function checkHealth(prisma: PrismaClient): Promise<HealthReport> {
  const started = performance.now()
  try {
    await prisma.$queryRaw`SELECT 1`
    const latencyMs = Math.round(performance.now() - started)
    const [courses, challengeDays, achievements] = await Promise.all([
      prisma.course.count(),
      prisma.challengeDay.count(),
      prisma.achievement.count(),
    ])
    return {
      status: 'ok',
      database: { status: 'up', latencyMs },
      content: { courses, challengeDays, achievements },
      timestamp: new Date().toISOString(),
    }
  } catch (err) {
    // Report a short, safe reason; never echo connection strings or stack traces.
    const raw = err instanceof Error ? err.message : String(err)
    const reason = /no such table|does not exist/i.test(raw)
      ? 'Database tables are missing. Run `npm run setup`.'
      : /unable to open|SQLITE_CANTOPEN|ECONNREFUSED|connect/i.test(raw)
        ? 'Cannot open the database. Run `npm run setup`.'
        : 'Database query failed.'
    return {
      status: 'degraded',
      database: { status: 'down', latencyMs: null, error: reason },
      content: null,
      timestamp: new Date().toISOString(),
    }
  }
}
