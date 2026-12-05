import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { strings } from '@/lib/json'
import { INTERVIEW_CATEGORIES } from '@/lib/interview'
import { shuffle } from '@/lib/quiz/grade'
import { PageHeader } from '@/components/ui'
import { MockInterview } from '@/components/interview/mock'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Mock interview' }
export const dynamic = 'force-dynamic'

export default async function MockPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requireUser()
  const { c } = await searchParams
  const category = c && INTERVIEW_CATEGORIES[c] ? c : 'linux'
  const all = await prisma.interviewQuestion.findMany({ where: { published: true, category } })
  const picked = shuffle(all).slice(0, 5).sort((a, b) => ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].indexOf(a.level) - ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].indexOf(b.level))
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow={<Link href={`/interview?c=${category}`} className="hover:text-ink">Interview Prep</Link>} title={`Mock interview: ${INTERVIEW_CATEGORIES[category]}`} description="Five questions, easiest first. Answer before you look, then rate yourself honestly." />
      <div className="mb-6 flex flex-wrap gap-2">
        {Object.entries(INTERVIEW_CATEGORIES).map(([k, v]) => (
          <Link key={k} href={`/interview/mock?c=${k}`} className={cn('rounded-full border px-3 py-1 text-xs', k === category ? 'border-accent text-accent' : 'border-line text-dim hover:text-ink')}>
            {v}
          </Link>
        ))}
      </div>
      <MockInterview key={category} category={INTERVIEW_CATEGORIES[category]!} questions={picked.map((q) => ({ id: q.id, question: q.question, answer: q.answer, level: q.level, followUps: strings(q.followUps) }))} />
    </div>
  )
}
