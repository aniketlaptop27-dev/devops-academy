import type { Metadata } from 'next'
import { Activity, Award, Cloud, Container, Download, ExternalLink, GitBranch, Hammer, Layers, Ship, Terminal, Trophy, Workflow, type LucideIcon } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { evaluateAchievements } from '@/lib/services/progress'
import { Callout, Card, EmptyState, PageHeader, SectionTitle } from '@/components/ui'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Achievements' }

const ICONS: Record<string, LucideIcon> = { Activity, Cloud, Container, GitBranch, Hammer, Layers, Ship, Terminal, Trophy, Workflow }

export default async function AchievementsPage() {
  const user = await requireUser()
  await evaluateAchievements(prisma, user.id)
  const [all, mine, certs] = await Promise.all([
    prisma.achievement.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.userAchievement.findMany({ where: { userId: user.id } }),
    prisma.certificate.findMany({ where: { userId: user.id }, orderBy: { issuedAt: 'desc' } }),
  ])
  const earned = new Map(mine.map((m) => [m.achievementId, m.earnedAt]))
  return (
    <>
      <PageHeader eyebrow="Progress" title="Achievements & Certificates" description={`${earned.size} of ${all.length} badges earned.`} />
      <section className="mb-10">
        <SectionTitle>Badges</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {all.map((a) => {
            const at = earned.get(a.id)
            const Icon = (a.icon && ICONS[a.icon]) || Award
            return (
              <Card key={a.id} className={cn('flex flex-col items-center gap-2 p-5 text-center', !at && 'opacity-50')}>
                <span className={cn('flex size-12 items-center justify-center rounded-full', at ? 'bg-signal/15 text-signal' : 'bg-surface-2 text-faint')}>
                  <Icon className="size-6" />
                </span>
                <div className="text-sm font-medium">{a.title}</div>
                <div className="text-xs text-dim">{a.description}</div>
                <div className="text-xs text-faint">{at ? `Earned ${at.toLocaleDateString('en-GB', { dateStyle: 'medium' })}` : 'Locked'}</div>
              </Card>
            )
          })}
        </div>
      </section>
      <section>
        <SectionTitle>Certificates</SectionTitle>
        <Callout className="mb-4">Certificates are issued automatically when you complete every lesson in a course, or all 30 challenge days. They are DevOps Academy completion certificates — not accredited or vendor qualifications.</Callout>
        {!certs.length ? (
          <EmptyState title="No certificates yet">Finish a course or the 30-Day Challenge to earn one.</EmptyState>
        ) : (
          <Card className="divide-y divide-line">
            {certs.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{c.title}</div>
                  <div className="font-mono text-xs text-faint">
                    {c.serial} · {c.issuedAt.toLocaleDateString('en-GB', { dateStyle: 'medium' })}
                  </div>
                </div>
                <a href={`/verify/${c.serial}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-dim hover:text-ink">
                  <ExternalLink className="size-3.5" /> Verify page
                </a>
                <a href={`/api/certificates/${c.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface-2 px-3 text-sm hover:border-accent/60">
                  <Download className="size-4" /> PDF
                </a>
              </div>
            ))}
          </Card>
        )}
      </section>
    </>
  )
}
