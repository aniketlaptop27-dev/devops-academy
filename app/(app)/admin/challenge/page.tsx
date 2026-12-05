import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/prisma'
import { PageHeader } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { PublishToggle } from '@/components/admin/controls'
import { VideoManager } from '@/components/admin/video-manager'

export const metadata: Metadata = { title: 'Admin · Challenge' }

export default async function AdminChallenge() {
  const days = await prisma.challengeDay.findMany({ orderBy: { dayNumber: 'asc' }, include: { videos: { orderBy: { order: 'asc' } }, _count: { select: { progress: { where: { status: 'COMPLETED' } } } } } })
  return (
    <>
      <PageHeader eyebrow="Admin" title="Challenge days" description="Publish days and attach verified videos to each one." />
      <AdminNav active="/admin/challenge" />
      <div className="flex flex-col gap-2">
        {days.map((d) => (
          <details key={d.id} className="rounded-lg border border-line bg-surface">
            <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm">
              <span className="w-14 font-mono text-xs text-faint">Day {d.dayNumber}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{d.title}</span>
              <span className="text-xs text-faint">
                {d._count.progress} completed · {d.videos.length} videos
              </span>
              <PublishToggle kind="challengeDay" id={d.id} published={d.published} />
            </summary>
            <div className="border-t border-line p-4">
              <Link href={`/challenge/day/${d.dayNumber}`} className="mb-3 inline-block text-xs text-accent hover:underline">
                Open day →
              </Link>
              <VideoManager challengeDayId={d.id} videos={d.videos.map((v) => ({ id: v.id, title: v.title, source: v.source, url: v.url, channel: v.channel, verifiedAt: v.verifiedAt?.toISOString() ?? null }))} />
            </div>
          </details>
        ))}
      </div>
    </>
  )
}
