import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { initialStateSchema } from '@/lib/validation/content'
import { Card, DifficultyBadge, PageHeader } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { Workbench } from '@/components/playground/workbench'
import { BookmarkButton } from '@/components/learn/bookmark-button'
import { CATEGORY_LABEL } from '@/lib/playground/labels'

export const metadata: Metadata = { title: 'Playground exercise' }

const LANG: Record<string, string> = { YAML: 'yaml', GITHUB_ACTIONS: 'yaml', KUBERNETES: 'yaml', ANSIBLE: 'yaml', TERRAFORM: 'hcl' }

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser()
  const ex = await prisma.playgroundExercise.findUnique({ where: { slug: (await params).slug } })
  if (!ex || !ex.published) notFound()
  const [passed, bookmark, siblings] = await Promise.all([
    prisma.playgroundAttempt.findFirst({ where: { userId: user.id, exerciseId: ex.id, passed: true } }),
    prisma.bookmark.findUnique({ where: { userId_targetType_targetId: { userId: user.id, targetType: 'PLAYGROUND_EXERCISE', targetId: ex.id } } }),
    prisma.playgroundExercise.findMany({ where: { category: ex.category, published: true }, orderBy: { order: 'asc' }, select: { slug: true, title: true } }),
  ])
  const initial = ex.initialState ? initialStateSchema.parse(ex.initialState) : undefined
  const i = siblings.findIndex((s) => s.slug === ex.slug)
  const next = siblings[i + 1]
  return (
    <>
      <PageHeader eyebrow={<Link href="/playground" className="hover:text-ink">Playground · {CATEGORY_LABEL[ex.category]}</Link>} title={ex.title} actions={<BookmarkButton targetType="PLAYGROUND_EXERCISE" targetId={ex.id} initial={Boolean(bookmark)} />} />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="flex flex-col gap-4">
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <DifficultyBadge value={ex.difficulty} />
              <span className="text-xs text-faint">{ex.kind === 'editor' ? 'Editor exercise' : 'Terminal exercise'}</span>
            </div>
            <div className="mb-1 text-sm font-medium">Objective</div>
            <p className="mb-4 text-sm text-dim">{ex.objective}</p>
            <Markdown className="text-sm">{ex.description}</Markdown>
            {ex.expectedOutput && (
              <>
                <div className="mt-4 mb-1 text-sm font-medium">Expected output</div>
                <pre className="overflow-x-auto rounded-md bg-surface-2 p-3 font-mono text-xs text-dim">{ex.expectedOutput}</pre>
              </>
            )}
          </Card>
          {next && (
            <Link href={`/playground/${next.slug}`} className="text-sm text-accent hover:underline">
              Next exercise: {next.title} →
            </Link>
          )}
        </aside>
        <div className="min-w-0">
          <Workbench exerciseId={ex.id} kind={ex.kind} initial={initial} starterCode={ex.starterCode} hint={ex.hint} expectedCommand={ex.expectedCommand} explanation={ex.explanation} language={LANG[ex.category]} passedBefore={Boolean(passed)} />
        </div>
      </div>
    </>
  )
}
