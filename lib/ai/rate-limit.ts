import type { PrismaClient } from '@/lib/generated/prisma/client'

/** Per-user AI limit, counted from stored messages so it survives restarts. */
export const AI_MESSAGES_PER_HOUR = 30

export async function aiQuota(db: PrismaClient, userId: string, now = new Date()) {
  const since = new Date(now.getTime() - 3_600_000)
  const used = await db.aIMessage.count({ where: { role: 'USER', createdAt: { gte: since }, conversation: { userId } } })
  return { used, limit: AI_MESSAGES_PER_HOUR, remaining: Math.max(0, AI_MESSAGES_PER_HOUR - used) }
}
