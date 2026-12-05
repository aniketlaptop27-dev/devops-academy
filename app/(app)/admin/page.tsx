import type { Metadata } from 'next'
import { prisma } from '@/lib/database/prisma'
import { requireAdmin } from '@/lib/auth/session'
import { Card, PageHeader, SectionTitle, Stat, Progress } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { StudyChart } from '@/components/dashboard/study-chart'
import { dailyMinutes } from '@/lib/progress/streak'
import { daysAgo } from '@/lib/time'

export const metadata: Metadata = { title: 'Admin' }

export default async function AdminHome() {
  await requireAdmin()
  const weekAgo = daysAgo(7)
  const [users, activeUsers, completions, attempts, avg, enrollments, challengeDone, perDay, days, activity, courses, aiMsgs] = await Promise.all([
    prisma.user.count(),
    prisma.studyActivity.groupBy({ by: ['userId'], where: { createdAt: { gte: weekAgo } } }),
    prisma.lessonProgress.count({ where: { status: 'COMPLETED' } }),
    prisma.quizAttempt.count({ where: { submittedAt: { not: null } } }),
    prisma.quizAttempt.aggregate({ where: { submittedAt: { not: null } }, _avg: { percent: true } }),
    prisma.challengeEnrollment.count(),
    prisma.challengeEnrollment.count({ where: { status: 'COMPLETED' } }),
    prisma.challengeProgress.groupBy({ by: ['challengeDayId'], where: { status: 'COMPLETED' }, _count: true }),
    prisma.challengeDay.findMany({ orderBy: { dayNumber: 'asc' }, select: { id: true, dayNumber: true } }),
    prisma.studyActivity.findMany({ where: { createdAt: { gte: daysAgo(30) } }, select: { createdAt: true, minutes: true } }),
    prisma.course.findMany({ orderBy: { order: 'asc' }, select: { title: true, _count: { select: { enrollments: true } } } }),
    prisma.aIMessage.count({ where: { role: 'USER', createdAt: { gte: weekAgo } } }),
  ])
  const byDay = new Map(perDay.map((p) => [p.challengeDayId, p._count]))
  const maxEnroll = Math.max(1, ...courses.map((c) => c._count.enrollments))
  return (
    <>
      <PageHeader eyebrow="Admin" title="Platform analytics" />
      <AdminNav active="/admin" />
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Users" value={users} hint={`${activeUsers.length} active in the last 7 days`} />
        <Stat label="Lessons completed" value={completions} />
        <Stat label="Quiz attempts" value={attempts} hint={attempts ? `Average ${Math.round(avg._avg.percent ?? 0)}%` : undefined} />
        <Stat label="Challenge" value={`${challengeDone}/${enrollments}`} hint={`completed / enrolled · ${aiMsgs} AI questions this week`} />
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <SectionTitle>Study minutes, all learners (30 days)</SectionTitle>
          <Card className="p-4">
            <StudyChart data={dailyMinutes(activity, 30)} />
          </Card>
          <SectionTitle>
            <span className="mt-8 block">Enrolments by course</span>
          </SectionTitle>
          <Card className="flex flex-col gap-2 p-4">
            {courses.map((c) => (
              <div key={c.title} className="flex items-center gap-3 text-sm">
                <span className="w-48 shrink-0 truncate text-dim">{c.title}</span>
                <Progress value={(c._count.enrollments / maxEnroll) * 100} label={c.title} />
                <span className="w-8 text-right tabular-nums">{c._count.enrollments}</span>
              </div>
            ))}
          </Card>
        </div>
        <div>
          <SectionTitle>Challenge completion by day</SectionTitle>
          <Card className="p-4">
            <p className="mb-3 text-xs text-faint">Learners who completed each day. A sharp drop shows where people get stuck.</p>
            <div className="grid grid-cols-10 gap-1.5">
              {days.map((d) => {
                const n = byDay.get(d.id) ?? 0
                const pct = enrollments ? n / enrollments : 0
                return (
                  <div key={d.id} className="flex flex-col items-center gap-1" title={`Day ${d.dayNumber}: ${n} learners`}>
                    <div className="flex h-20 w-full items-end rounded bg-surface-2">
                      <div className="w-full rounded bg-accent" style={{ height: `${Math.max(pct * 100, n ? 6 : 0)}%` }} />
                    </div>
                    <span className="text-[10px] text-faint tabular-nums">{d.dayNumber}</span>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
