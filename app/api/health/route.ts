import { NextResponse } from 'next/server'
import { prisma } from '@/lib/database/prisma'
import { checkHealth } from '@/lib/system/health'

export const dynamic = 'force-dynamic'

/** GET /api/health — used by Docker health checks and CI smoke tests. */
export async function GET() {
  const report = await checkHealth(prisma)
  return NextResponse.json(report, {
    status: report.status === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}
