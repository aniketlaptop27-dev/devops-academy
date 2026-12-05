import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Flame } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { dailyMinutes, streaks } from '@/lib/progress/streak'
import { dayStates, getEnrollment } from '@/lib/services/challenge'
import { nextDay } from '@/lib/challenge/rules'
import { daysAgo } from '@/lib/time'
import { ButtonLink, Card, EmptyState, PageHeader, Progress, SectionTitle, Stat } from '@/components/ui'
import { StudyChart } from '@/components/dashboard/study-chart'
import { LogSession } from '@/components/dashboard/log-session'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function Dashboard() {
  const user = await requireUser()
  const since = daysAgo(400)
  const [activities, lessonsDone, enrollments, quizStats, playgroundPassed, achievements, enrollment, states, courses, lessonsByCourse] = await Promise.all([
    prisma.studyActivity.findMany({ where: { userId: user.id, createdAt: { gte: since } }, orderBy: { createdAt: 'desc' } }),
    prisma.lessonProgress.findMany({ where: { userId: user.id, status: 'COMPLETED' }, select: { lessonId: true } }),
    prisma.courseEnrollment.findMany({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' }, include: { course: true, lastLesson: true } }),
    prisma.quizAttempt.aggregate({ where: { userId: user.id, submittedAt: { not: null } }, _avg: { percent: true }, _count: true }),
    prisma.playgroundAttempt.findMany({ where: { userId: user.id, passed: true }, distinct: ['exerciseId'], select: { exerciseId: true } }),
    prisma.userAchievement.count({ where: { userId: user.id } }),
    getEnrollment(prisma, user.id),
    dayStates(prisma, user.id),
    prisma.course.findMany({ where: { published: true }, orderBy: { order: 'asc' }, select: { id: true, slug: true, title: true } }),
    prisma.lesson.findMany({ where: { published: true }, select: { id: true, module: { select: { courseId: true } } } }),
  ])
  const s = streaks(activities.map((a) => a.createdAt))
  const chart = dailyMinutes(activities, 14)
  const weekMinutes = chart.slice(-7).reduce((n, d) => n + d.minutes, 0)
  const doneSet = new Set(lessonsDone.map((l) => l.lessonId))
  const perCourse = courses
    .map((c) => {
      const ids = lessonsByCourse.filter((l) => l.module.courseId === c.id).map((l) => l.id)
      const done = ids.filter((i) => doneSet.has(i)).length
      return { ...c, total: ids.length, done, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 }
    })
    .filter((c) => c.done > 0 || enrollments.some((e) => e.courseId === c.id))
  const daysDone = states.filter((d) => d.completed).length
  const current = enrollments.find((e) => !e.completedAt && e.lastLesson)
  const challengeDay = nextDay([...states])
  const first = user.name.split(' ')[0]

  return (
    <>
      <PageHeader title={`Welcome back, ${first}`} description={s.current ? `You are on a ${s.current}-day study streak. Keep it going!` : 'Pick up where you left off, or start something new.'} />
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Streak" value={<span className="flex items-center gap-1.5">{s.current}<Flame className={`size-5 ${s.current ? 'text-signal' : 'text-faint'}`} /></span>} hint={`Longest ${s.longest} day${s.longest === 1 ? '' : 's'}`} />
        <Stat label="This week" value={`${weekMinutes} min`} hint={`${s.activeDays} active day${s.activeDays === 1 ? '' : 's'} total`} />
        <Stat label="Lessons" value={lessonsDone.length} hint={`of ${lessonsByCourse.length} published`} />
        <Stat label="Challenge" value={`${daysDone}/30`} hint={enrollment ? enrollment.status.toLowerCase() : 'not started'} />
        <Stat label="Quiz average" value={quizStats._count ? `${Math.round(quizStats._avg.percent ?? 0)}%` : '—'} hint={`${quizStats._count} attempt${quizStats._count === 1 ? '' : 's'} · ${playgroundPassed.length} exercise${playgroundPassed.length === 1 ? '' : 's'} passed`} />
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="text-xs uppercase tracking-wider text-faint">Continue learning</div>
            {current ? (
              <>
                <div className="mt-1 font-semibold">{current.lastLesson!.title}</div>
                <div className="text-sm text-dim">{current.course.title}</div>
              </>
            ) : (
              <div className="mt-1 text-sm text-dim">Start with DevOps Fundamentals, or open any course in the library.</div>
            )}
          </div>
          <ButtonLink href={current ? `/courses/${current.course.slug}/${current.lastLesson!.slug}` : '/courses/devops-fundamentals'} className="self-start">
            {current ? 'Resume lesson' : 'Start learning'} <ArrowRight className="size-4" />
          </ButtonLink>
        </Card>
        <Card className="flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="text-xs uppercase tracking-wider text-faint">30-Day Challenge</div>
            {enrollment ? (
              <>
                <div className="mt-1 font-semibold">{daysDone === 30 ? 'Completed — congratulations!' : `Next up: Day ${challengeDay}`}</div>
                <Progress value={(daysDone / 30) * 100} className="mt-3" />
              </>
            ) : (
              <div className="mt-1 text-sm text-dim">A guided hour a day for 30 days, from Linux to Kubernetes.</div>
            )}
          </div>
          <ButtonLink href={enrollment ? (daysDone === 30 ? '/challenge' : `/challenge/day/${challengeDay}`) : '/challenge'} variant={enrollment ? 'primary' : 'secondary'} className="self-start">
            {enrollment ? (daysDone === 30 ? 'View challenge' : `Open Day ${challengeDay}`) : 'Start the challenge'} <ArrowRight className="size-4" />
          </ButtonLink>
        </Card>
      </div>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0">
          <SectionTitle>Study time — last 14 days</SectionTitle>
          <Card className="p-4">
            <StudyChart data={chart} />
            <div className="mt-4 border-t border-line pt-4">
              <div className="mb-2 text-xs text-faint">Studied outside the app? Log it so your streak counts it.</div>
              <LogSession />
            </div>
          </Card>

          <SectionTitle>
            <span className="mt-8 block">Course progress</span>
          </SectionTitle>
          {perCourse.length ? (
            <Card className="divide-y divide-line">
              {perCourse.map((c) => (
                <Link key={c.id} href={`/courses/${c.slug}`} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-2/50">
                  <span className="min-w-0 flex-1 truncate text-sm">{c.title}</span>
                  <Progress value={c.pct} className="w-28" label={`${c.title} progress`} />
                  <span className="w-10 text-right text-xs tabular-nums text-dim">{c.pct}%</span>
                </Link>
              ))}
            </Card>
          ) : (
            <EmptyState title="No courses started yet" action={<ButtonLink href="/courses" variant="secondary" size="sm">Browse the library</ButtonLink>} />
          )}
        </div>
        <div className="min-w-0">
          <SectionTitle>Recent activity</SectionTitle>
          {activities.length ? (
            <Card className="divide-y divide-line">
              {activities.slice(0, 10).map((a) => (
                <div key={a.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="min-w-0 flex-1">{a.label}</span>
                  <span className="shrink-0 text-xs text-faint">{a.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                </div>
              ))}
            </Card>
          ) : (
            <p className="text-sm text-dim">Your completed lessons, quizzes and exercises will show up here.</p>
          )}
          <Link href="/achievements" className="mt-4 block text-sm text-accent hover:underline">
            {achievements} badge{achievements === 1 ? '' : 's'} earned — view achievements →
          </Link>
        </div>
      </div>
    </>
  )
}
