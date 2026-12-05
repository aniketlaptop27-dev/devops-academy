import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2, Flag, Lock, Trophy } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { dayAccess, nextDay, weeklyProgress } from '@/lib/challenge/rules'
import { dayStates, getEnrollment } from '@/lib/services/challenge'
import { Badge, ButtonLink, Callout, Card, PageHeader, Progress, SectionTitle } from '@/components/ui'
import { ChallengeControls, StartChallenge } from '@/components/challenge/controls'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: '30-Day DevOps Challenge' }

const WEEKS = ['Foundations: Linux, networking, Git', 'Automation and containers', 'CI/CD, cloud and infrastructure as code', 'Kubernetes, observability and job readiness']

export default async function ChallengePage() {
  const user = await requireUser()
  const [enrollment, days, states] = await Promise.all([getEnrollment(prisma, user.id), prisma.challengeDay.findMany({ orderBy: { dayNumber: 'asc' } }), dayStates(prisma, user.id)])
  const done = states.filter((s) => s.completed).length
  const current = nextDay([...states])
  const weekly = weeklyProgress(states)

  return (
    <>
      <PageHeader
        eyebrow="Guided path"
        title="30-Day DevOps Challenge"
        description="About an hour a day: read, watch where available, practise, complete the checklist and pass the daily quiz. Weekly assessments on days 7, 14 and 21, and a final exam on day 30."
        actions={enrollment && <ChallengeControls status={enrollment.status} mode={enrollment.mode} />}
      />
      {!enrollment ? (
        <StartChallenge />
      ) : (
        <>
          {enrollment.status === 'PAUSED' && (
            <Callout tone="warn" title="Challenge paused" className="mb-6">
              Your progress is saved. Resume whenever you are ready — there are no deadlines.
            </Callout>
          )}
          {enrollment.status === 'COMPLETED' && (
            <Callout tone="ok" title="Challenge complete" className="mb-6">
              You finished all 30 days. Your completion certificate is in <Link href="/achievements" className="underline">Achievements</Link>.
            </Callout>
          )}
          <div className="mb-8 grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Card className="p-5">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-dim">
                  {done} of 30 days complete · attempt {enrollment.attempt}
                </span>
                <span className="font-medium tabular-nums">{Math.round((done / 30) * 100)}%</span>
              </div>
              <Progress value={(done / 30) * 100} />
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {weekly.map((w) => (
                  <div key={w.week}>
                    <div className="text-xs text-faint">Week {w.week}</div>
                    <div className="text-sm font-medium tabular-nums">
                      {w.done}/{w.total}
                    </div>
                    <Progress value={w.percent} className="mt-1" label={`Week ${w.week}`} />
                  </div>
                ))}
              </div>
            </Card>
            <Card className="flex flex-col justify-between gap-3 p-5">
              <div>
                <div className="text-xs uppercase tracking-wider text-faint">Up next</div>
                <div className="mt-1 font-semibold">
                  Day {current}: {days.find((d) => d.dayNumber === current)?.title}
                </div>
              </div>
              <ButtonLink href={`/challenge/day/${current}`}>Open Day {current}</ButtonLink>
            </Card>
          </div>

          {[1, 2, 3, 4].map((week) => (
            <section key={week} className="mb-8">
              <SectionTitle>
                Week {week} <span className="ml-2 text-sm font-normal text-dim">{WEEKS[week - 1]}</span>
              </SectionTitle>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {days
                  .filter((d) => d.week === week)
                  .map((d) => {
                    const st = states.find((s) => s.dayNumber === d.dayNumber)!
                    const access = dayAccess(d.dayNumber, enrollment.mode, states, enrollment.status)
                    const inner = (
                      <Card className={cn('flex h-full items-start gap-3 p-4 transition', access.open && 'hover:border-accent/50', st.completed && 'border-ok/30', !access.open && 'opacity-60')}>
                        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-md font-mono text-sm', st.completed ? 'bg-ok/15 text-ok' : d.dayNumber === current ? 'bg-accent/15 text-accent' : 'bg-surface-2 text-dim')}>
                          {st.completed ? <CheckCircle2 className="size-4" /> : !access.open ? <Lock className="size-3.5" /> : d.dayNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs text-faint">Day {d.dayNumber}</div>
                          <div className="text-sm font-medium">{d.title}</div>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {d.isAssessment && (
                              <Badge tone="warn">
                                <Trophy className="size-3" /> {d.dayNumber === 30 ? 'Final exam' : 'Assessment'}
                              </Badge>
                            )}
                            {d.projectMilestone && (
                              <Badge tone="accent">
                                <Flag className="size-3" /> Milestone
                              </Badge>
                            )}
                            {!d.published && <Badge>Planned</Badge>}
                          </div>
                        </div>
                      </Card>
                    )
                    return access.open ? (
                      <Link key={d.id} href={`/challenge/day/${d.dayNumber}`}>
                        {inner}
                      </Link>
                    ) : (
                      <div key={d.id} title={access.reason}>
                        {inner}
                      </div>
                    )
                  })}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  )
}
