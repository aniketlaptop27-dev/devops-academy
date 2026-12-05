import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CheckCircle2, XCircle } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { attemptReview, QuizError } from '@/lib/services/quiz'
import { Badge, ButtonLink, Card, PageHeader } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Quiz review' }

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  let data
  try {
    data = await attemptReview(prisma, user.id, (await params).id)
  } catch (e) {
    if (e instanceof QuizError) notFound()
    throw e
  }
  const { attempt, items } = data
  const quiz = await prisma.quiz.findUniqueOrThrow({ where: { id: attempt.quizId }, include: { challengeDay: true, course: true } })
  const back = quiz.challengeDay ? `/challenge/day/${quiz.challengeDay.dayNumber}` : quiz.course ? `/courses/${quiz.course.slug}` : '/quizzes'
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Results" title={quiz.title} actions={<><ButtonLink href={`/quizzes/${quiz.slug}`} variant="secondary">Try again</ButtonLink><ButtonLink href={back}>Continue</ButtonLink></>} />
      <Card className={cn('mb-8 flex flex-wrap items-center gap-6 p-6', attempt.passed ? 'border-ok/40' : 'border-bad/40')}>
        <div className={cn('text-4xl font-semibold tabular-nums', attempt.passed ? 'text-ok' : 'text-bad')}>{attempt.percent}%</div>
        <div className="text-sm">
          <div className="font-medium">{attempt.passed ? 'Passed' : 'Not passed yet'} — pass mark {quiz.passingScore}%</div>
          <div className="text-dim">
            {attempt.score} of {attempt.maxScore} correct{attempt.timeSpentSeconds ? ` · ${Math.floor(attempt.timeSpentSeconds / 60)} min ${attempt.timeSpentSeconds % 60} s` : ''}
          </div>
        </div>
      </Card>
      <ol className="flex flex-col gap-4">
        {items.map(({ question: q, response, correct, accepted }, i) => {
          const chosen = new Set(Array.isArray(response) ? response : response ? [response] : [])
          return (
            <li key={q.id}>
              <Card className="p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-xs text-faint">
                    Question {i + 1} · {q.topic}
                  </span>
                  {correct ? (
                    <Badge tone="ok">
                      <CheckCircle2 className="size-3" /> Correct
                    </Badge>
                  ) : (
                    <Badge tone="bad">
                      <XCircle className="size-3" /> Incorrect
                    </Badge>
                  )}
                </div>
                <Markdown className="text-[15px]">{q.prompt}</Markdown>
                {q.codeSnippet && <Markdown>{'```' + (q.codeLanguage ?? '') + '\n' + q.codeSnippet + '\n```'}</Markdown>}
                {q.answers.length > 0 ? (
                  <ul className="mt-3 flex flex-col gap-1.5">
                    {q.answers.map((a) => (
                      <li key={a.id} className={cn('flex items-start gap-2 rounded-md border px-3 py-2 text-sm', a.isCorrect ? 'border-ok/50 bg-ok/5' : chosen.has(a.id) ? 'border-bad/50 bg-bad/5' : 'border-line')}>
                        <span className="mt-0.5 w-4 shrink-0">{a.isCorrect ? '✓' : chosen.has(a.id) ? '✗' : ''}</span>
                        <span>
                          {a.text}
                          {chosen.has(a.id) && <span className="ml-2 text-xs text-faint">(your answer)</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                    <div className="rounded-md border border-line px-3 py-2">
                      <div className="text-xs text-faint">Your answer</div>
                      <div className="font-mono">{typeof response === 'string' && response ? response : '—'}</div>
                    </div>
                    <div className="rounded-md border border-ok/50 bg-ok/5 px-3 py-2">
                      <div className="text-xs text-faint">Accepted</div>
                      <div className="font-mono">{accepted.join('  ·  ')}</div>
                    </div>
                  </div>
                )}
                <div className="mt-4 border-t border-line pt-3 text-sm">
                  <span className="font-medium">Why: </span>
                  <span className="text-dim">{q.explanation}</span>
                </div>
              </Card>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
