import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, ArrowRight, Clock, ExternalLink, Flag, ListChecks, SquareTerminal, Trophy } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { dayAccess } from '@/lib/challenge/rules'
import { dayStates, getEnrollment } from '@/lib/services/challenge'
import { bestScore } from '@/lib/services/quiz'
import { numbers, records, strings } from '@/lib/json'
import { Badge, ButtonLink, Callout, Card, SectionTitle } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { VideoPanel } from '@/components/learn/video-panel'
import { BookmarkButton } from '@/components/learn/bookmark-button'
import { DayChecklist } from '@/components/challenge/day-checklist'
import { CodeBlock } from '@/components/markdown/code-block'

type Params = Promise<{ n: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const n = Number((await params).n)
  return { title: `Day ${n}` }
}

const SECTIONS = [
  ['objectives', 'Objectives'],
  ['video', 'Video'],
  ['notes', 'Notes'],
  ['terms', 'Key terms'],
  ['demo', 'Demonstration'],
  ['commands', 'Commands'],
  ['practice', 'Practice'],
  ['assignment', 'Assignment'],
  ['quiz', 'Quiz'],
  ['checklist', 'Checklist'],
  ['summary', 'Summary'],
  ['resources', 'Resources'],
  ['next', 'Up next'],
] as const

export default async function DayPage({ params, searchParams }: { params: Params; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser()
  const n = Number((await params).n)
  if (!Number.isInteger(n) || n < 1 || n > 30) notFound()
  const { error } = await searchParams
  const enrollment = await getEnrollment(prisma, user.id)
  if (!enrollment) redirect('/challenge')
  const states = await dayStates(prisma, user.id)
  const access = dayAccess(n, enrollment.mode, states, enrollment.status)
  const day = await prisma.challengeDay.findUnique({ where: { dayNumber: n }, include: { videos: { orderBy: { order: 'asc' } }, quizzes: { where: { published: true } } } })
  if (!day) notFound()

  if (!access.open)
    return (
      <div className="mx-auto max-w-2xl">
        <Link href="/challenge" className="mb-6 inline-flex items-center gap-1 text-sm text-dim hover:text-ink">
          <ArrowLeft className="size-4" /> Challenge overview
        </Link>
        <h1 className="text-2xl font-semibold">
          Day {n}: {day.title}
        </h1>
        <Callout tone="warn" title="This day is locked" className="mt-6">
          {access.reason}
        </Callout>
      </div>
    )

  const progress = enrollment.progress.find((p) => p.challengeDayId === day.id)
  const quiz = day.quizzes[0]
  const best = quiz ? await bestScore(prisma, user.id, quiz.id) : null
  const bookmark = await prisma.bookmark.findUnique({ where: { userId_targetType_targetId: { userId: user.id, targetType: 'CHALLENGE_DAY', targetId: day.id } } })
  const terms = records<{ term: string; definition: string }>(day.keyTerms)
  const commands = records<{ command: string; explanation: string }>(day.commands)
  const resources = records<{ title: string; url: string }>(day.resources)
  const checklist = strings(day.checklist)
  const complete = progress?.status === 'COMPLETED'
  const practice = await prisma.playgroundExercise.findMany({ where: { published: true, category: { in: practiceCategories(n) } }, orderBy: [{ category: 'asc' }, { order: 'asc' }], take: 3, select: { slug: true, title: true, category: true } })

  return (
    <div className="grid gap-10 lg:grid-cols-[180px_1fr]">
      <nav className="sticky top-20 hidden h-fit flex-col gap-1 text-sm lg:flex" aria-label="Sections">
        <Link href="/challenge" className="mb-3 inline-flex items-center gap-1 text-dim hover:text-ink">
          <ArrowLeft className="size-4" /> Overview
        </Link>
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded px-2 py-1 text-dim hover:bg-surface-2 hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      <article className="min-w-0 max-w-3xl">
        <header className="mb-8">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-faint">
            <span>
              Week {day.week} · Day {n} of 30
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3" /> ~{day.estimatedMinutes} min
            </span>
            {complete && <Badge tone="ok">Completed</Badge>}
            {day.isAssessment && (
              <Badge tone="warn">
                <Trophy className="size-3" /> {n === 30 ? 'Final exam day' : 'Assessment day'}
              </Badge>
            )}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">{day.title}</h1>
          <p className="mt-3 text-lg text-dim">{day.summary}</p>
          <div className="mt-5">
            <BookmarkButton targetType="CHALLENGE_DAY" targetId={day.id} initial={Boolean(bookmark)} />
          </div>
        </header>

        {error && (
          <Callout tone="bad" className="mb-6">
            {error}
          </Callout>
        )}

        {!day.published ? (
          <Callout tone="warn" title="Planned content">
            The full material for this day has not been published yet. The schedule below shows what it will cover.
          </Callout>
        ) : null}

        {day.projectMilestone && (
          <Callout tone="info" title={<span className="flex items-center gap-2"><Flag className="size-4" /> Project milestone</span>} className="mb-8">
            {day.projectMilestone}
          </Callout>
        )}

        <section id="objectives" className="mb-10 scroll-mt-20">
          <SectionTitle>Objectives</SectionTitle>
          <ul className="list-disc space-y-1.5 pl-5 text-dim">
            {strings(day.objectives).map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-1">
            {strings(day.topics).map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>
        </section>

        <section id="video" className="mb-10 scroll-mt-20">
          <SectionTitle>Video</SectionTitle>
          <VideoPanel videos={day.videos} />
        </section>

        {day.notes && (
          <section id="notes" className="mb-10 scroll-mt-20">
            <SectionTitle>Notes</SectionTitle>
            <Markdown>{day.notes}</Markdown>
          </section>
        )}

        {terms.length > 0 && (
          <section id="terms" className="mb-10 scroll-mt-20">
            <SectionTitle>Key terms</SectionTitle>
            <dl className="grid gap-3 sm:grid-cols-2">
              {terms.map((t) => (
                <Card key={t.term} className="p-4">
                  <dt className="font-mono text-sm font-medium text-accent">{t.term}</dt>
                  <dd className="mt-1 text-sm text-dim">{t.definition}</dd>
                </Card>
              ))}
            </dl>
          </section>
        )}

        {day.demonstration && (
          <section id="demo" className="mb-10 scroll-mt-20">
            <SectionTitle>Demonstration</SectionTitle>
            <Markdown>{day.demonstration}</Markdown>
          </section>
        )}

        {commands.length > 0 && (
          <section id="commands" className="mb-10 scroll-mt-20">
            <SectionTitle>Commands to know</SectionTitle>
            <div className="flex flex-col gap-3">
              {commands.map((c) => (
                <div key={c.command}>
                  <CodeBlock language="bash">
                    <code>{c.command}</code>
                  </CodeBlock>
                  <p className="-mt-2 text-sm text-dim">{c.explanation}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section id="practice" className="mb-10 scroll-mt-20">
          <SectionTitle>Practice</SectionTitle>
          {practice.length ? (
            <div className="grid gap-2 sm:grid-cols-3">
              {practice.map((p) => (
                <Link key={p.slug} href={`/playground/${p.slug}`}>
                  <Card className="h-full p-4 text-sm transition hover:border-accent/50">
                    <SquareTerminal className="mb-2 size-4 text-accent" />
                    <div className="font-medium">{p.title}</div>
                    <div className="mt-1 text-xs text-faint">{p.category.replace('_', ' ').toLowerCase()} · simulated</div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-dim">Practise today’s commands on your own machine using the commands above.</p>
          )}
        </section>

        {day.assignment && (
          <section id="assignment" className="mb-10 scroll-mt-20">
            <SectionTitle>Assignment</SectionTitle>
            <Card className="p-5">
              <Markdown>{day.assignment}</Markdown>
            </Card>
          </section>
        )}

        <section id="quiz" className="mb-10 scroll-mt-20">
          <SectionTitle>{n === 30 ? 'Final exam' : day.isAssessment ? 'Weekly assessment' : 'Daily quiz'}</SectionTitle>
          {quiz ? (
            <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <div className="flex items-center gap-2 font-medium">
                  <ListChecks className="size-4 text-accent" /> {quiz.title}
                </div>
                <div className="mt-1 text-dim">
                  {quiz.questionsPerAttempt} questions{quiz.timeLimitSeconds ? ` · ${Math.round(quiz.timeLimitSeconds / 60)} min time limit` : ''} · pass mark {quiz.passingScore}%
                  {best && ` · best ${best.percent}% ${best.passed ? '✓' : ''}`}
                </div>
              </div>
              <ButtonLink href={`/quizzes/${quiz.slug}`} variant={best?.passed ? 'secondary' : 'primary'}>
                {best ? 'Retake' : 'Start'}
              </ButtonLink>
            </Card>
          ) : (
            <p className="text-sm text-dim">No quiz for this day.</p>
          )}
        </section>

        <section id="checklist" className="mb-10 scroll-mt-20">
          <SectionTitle>Checklist</SectionTitle>
          {checklist.length ? (
            <DayChecklist day={n} items={checklist} initial={numbers(progress?.checklistDone ?? [])} hasQuiz={Boolean(quiz)} disabled={!day.published} />
          ) : (
            <p className="text-sm text-dim">The checklist will appear when this day is published.</p>
          )}
          <p className="mt-2 text-xs text-faint">A day is complete when every item is ticked{quiz ? ' and the quiz is passed' : ''}.</p>
        </section>

        {day.dailySummary && (
          <section id="summary" className="mb-10 scroll-mt-20">
            <SectionTitle>Summary</SectionTitle>
            <Markdown>{day.dailySummary}</Markdown>
          </section>
        )}

        {resources.length > 0 && (
          <section id="resources" className="mb-10 scroll-mt-20">
            <SectionTitle>Resources</SectionTitle>
            <ul className="flex flex-col gap-2">
              {resources.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-accent hover:underline">
                    <ExternalLink className="size-3.5" /> {r.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="next" className="scroll-mt-20 border-t border-line pt-8">
          <SectionTitle>Up next</SectionTitle>
          {day.nextPreview && <p className="mb-4 text-dim">{day.nextPreview}</p>}
          <div className="flex justify-between gap-3">
            {n > 1 ? (
              <ButtonLink href={`/challenge/day/${n - 1}`} variant="ghost">
                <ArrowLeft className="size-4" /> Day {n - 1}
              </ButtonLink>
            ) : (
              <span />
            )}
            {n < 30 && (
              <ButtonLink href={`/challenge/day/${n + 1}`} variant="secondary">
                Day {n + 1} <ArrowRight className="size-4" />
              </ButtonLink>
            )}
          </div>
        </section>
      </article>
    </div>
  )
}

/** Which playground categories fit a given challenge day. */
function practiceCategories(n: number) {
  type C = 'LINUX' | 'GIT' | 'DOCKER' | 'NETWORKING' | 'BASH' | 'YAML' | 'GITHUB_ACTIONS' | 'TERRAFORM' | 'ANSIBLE' | 'KUBERNETES'
  const map: Record<number, C[]> = {
    2: ['LINUX'], 3: ['LINUX'], 4: ['LINUX'], 5: ['NETWORKING'], 6: ['GIT'], 7: ['BASH'], 8: ['DOCKER'], 9: ['DOCKER'], 10: ['DOCKER'],
    11: ['YAML', 'GITHUB_ACTIONS'], 12: ['GITHUB_ACTIONS'], 13: ['GITHUB_ACTIONS'], 17: ['TERRAFORM'], 18: ['TERRAFORM'], 19: ['ANSIBLE'], 20: ['ANSIBLE'],
    22: ['KUBERNETES'], 23: ['KUBERNETES'], 24: ['KUBERNETES'], 25: ['KUBERNETES'], 28: ['GIT', 'DOCKER'],
  }
  return map[n] ?? []
}
