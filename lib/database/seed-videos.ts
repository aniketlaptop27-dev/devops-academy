import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { PrismaClient } from '@/lib/generated/prisma/client'

/**
 * Registers the AI-generated lesson videos shipped in public/videos (if present).
 * Each lesson gets its narrated video; challenge days link to the videos for their topics.
 * Rows are matched by (lesson|day, url) so re-seeding updates instead of duplicating.
 */
interface ManifestEntry {
  course: string
  lesson: string
  title: string
  url: string
  subtitlesUrl: string
  durationSeconds: number
  transcript: string
}

export async function seedVideos(prisma: PrismaClient, root = process.cwd()): Promise<number> {
  const manifestPath = join(root, 'public', 'videos', 'manifest.json')
  if (!existsSync(manifestPath)) return 0
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestEntry[]
  const dayMapPath = join(root, 'content', 'challenge', 'day-videos.json')
  const dayMap = existsSync(dayMapPath) ? (JSON.parse(readFileSync(dayMapPath, 'utf8')) as Record<string, string[]>) : {}
  const byKey = new Map(manifest.map((m) => [`${m.course}/${m.lesson}`, m]))

  const upsert = async (where: { lessonId?: string; challengeDayId?: string }, m: ManifestEntry, order: number) => {
    const data = {
      title: m.title,
      source: 'AI_RENDERED' as const,
      url: m.url,
      subtitlesUrl: m.subtitlesUrl,
      durationSeconds: Math.round(m.durationSeconds),
      transcript: m.transcript,
      channel: 'DevOps Academy (AI-generated)',
      verifiedAt: new Date(),
      order,
    }
    const existing = await prisma.video.findFirst({ where: { ...where, url: m.url } })
    if (existing) await prisma.video.update({ where: { id: existing.id }, data })
    else await prisma.video.create({ data: { ...data, ...where } })
  }

  let count = 0
  for (const m of manifest) {
    const lesson = await prisma.lesson.findFirst({ where: { slug: m.lesson, module: { course: { slug: m.course } } } })
    if (!lesson) continue
    await upsert({ lessonId: lesson.id }, m, 0)
    count++
  }
  for (const [day, keys] of Object.entries(dayMap)) {
    const d = await prisma.challengeDay.findUnique({ where: { dayNumber: Number(day) } })
    if (!d) continue
    for (const [i, key] of keys.entries()) {
      const m = byKey.get(key)
      if (m) await upsert({ challengeDayId: d.id }, m, i)
    }
  }
  return count
}
