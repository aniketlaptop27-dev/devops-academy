import type { Metadata } from 'next'
import Link from 'next/link'
import { MessagesSquare, Sparkles } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { INTERVIEW_CATEGORIES } from '@/lib/interview'
import { Badge, ButtonLink, DifficultyBadge, EmptyState, PageHeader } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Interview Prep' }

export default async function InterviewPage({ searchParams }: { searchParams: Promise<{ c?: string; level?: string }> }) {
  await requireUser()
  const sp = await searchParams
  const category = sp.c && INTERVIEW_CATEGORIES[sp.c] ? sp.c : 'linux'
  const level = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].includes(sp.level ?? '') ? (sp.level as 'BEGINNER') : undefined
  const [unsorted, counts] = await Promise.all([
    prisma.interviewQuestion.findMany({ where: { published: true, category, level }, orderBy: { order: 'asc' } }),
    prisma.interviewQuestion.groupBy({ by: ['category'], where: { published: true }, _count: true }),
  ])
  const rank = { BEGINNER: 0, INTERMEDIATE: 1, ADVANCED: 2 } as const
  const questions = [...unsorted].sort((a, b) => rank[a.level] - rank[b.level] || a.order - b.order)
  const count = new Map(counts.map((c) => [c.category, c._count]))
  const href = (c: string, l?: string) => `/interview?c=${c}${l ? `&level=${l}` : ''}`
  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Interview Prep"
        description="Questions real DevOps interviews ask, from beginner to scenario-based, with model answers and likely follow-ups."
        actions={
          <>
            <ButtonLink href={`/interview/mock?c=${category}`}>
              <MessagesSquare className="size-4" /> Mock interview
            </ButtonLink>
            <ButtonLink href="/mentor?action=interview" variant="secondary">
              <Sparkles className="size-4" /> Practise with the AI
            </ButtonLink>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(INTERVIEW_CATEGORIES).map(([k, v]) => (
          <Link key={k} href={href(k, level)} className={cn('rounded-full border px-3 py-1 text-sm', k === category ? 'border-accent text-accent' : 'border-line text-dim hover:text-ink')}>
            {v} <span className="text-faint">{count.get(k) ?? 0}</span>
          </Link>
        ))}
      </div>
      <div className="mb-6 flex gap-2 text-sm">
        {[undefined, 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((l) => (
          <Link key={l ?? 'all'} href={href(category, l)} className={cn('rounded px-2 py-1', level === l ? 'bg-surface-2 text-ink' : 'text-dim hover:text-ink')}>
            {l ? l.charAt(0) + l.slice(1).toLowerCase() : 'All levels'}
          </Link>
        ))}
      </div>
      {!questions.length && <EmptyState title="No questions here yet" />}
      <div className="flex flex-col gap-2">
        {questions.map((q) => (
          <details key={q.id} className="group rounded-lg border border-line bg-surface p-4 open:border-accent/40">
            <summary className="flex cursor-pointer list-none items-start gap-3">
              <span className="min-w-0 flex-1 font-medium">{q.question}</span>
              <span className="flex shrink-0 gap-1">
                {q.isScenario && <Badge tone="accent">Scenario</Badge>}
                <DifficultyBadge value={q.level} />
              </span>
            </summary>
            <div className="mt-4 border-t border-line pt-4">
              <Markdown className="text-sm">{q.answer}</Markdown>
              {strings(q.followUps).length > 0 && (
                <div className="mt-4 text-sm">
                  <div className="mb-1 font-medium">Likely follow-ups</div>
                  <ul className="list-disc space-y-1 pl-5 text-dim">
                    {strings(q.followUps).map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
    </>
  )
}
