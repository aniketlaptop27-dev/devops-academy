import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { CATEGORY_LABEL } from '@/lib/playground/labels'
import { Callout, Card, DifficultyBadge, EmptyState, PageHeader, SectionTitle } from '@/components/ui'

export const metadata: Metadata = { title: 'DevOps Playground' }


export default async function PlaygroundPage() {
  const user = await requireUser()
  const exercises = await prisma.playgroundExercise.findMany({ where: { published: true }, orderBy: [{ category: 'asc' }, { order: 'asc' }] })
  const passed = new Set((await prisma.playgroundAttempt.findMany({ where: { userId: user.id, passed: true }, select: { exerciseId: true }, distinct: ['exerciseId'] })).map((a) => a.exerciseId))
  const cats = Object.keys(CATEGORY_LABEL).filter((c) => exercises.some((e) => e.category === c))
  return (
    <>
      <PageHeader eyebrow="Practise" title="DevOps Playground" description={`${passed.size} of ${exercises.length} exercises passed. Type real commands into a simulated terminal or write YAML in the editor, then check your work.`} />
      <Callout className="mb-8" title="How the playground works">
        Commands are interpreted by a simulator in your browser — a model of a Linux shell, a Git repository and a Docker host. Nothing is executed on your computer or on a server, so you cannot break anything. Output is realistic but simulated; use the labs to run the same commands for real.
      </Callout>
      {!exercises.length && <EmptyState title="No exercises yet">Run npm run setup to load the playground exercises.</EmptyState>}
      {cats.map((cat) => (
        <section key={cat} className="mb-8">
          <SectionTitle>{CATEGORY_LABEL[cat]}</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {exercises
              .filter((e) => e.category === cat)
              .map((e) => (
                <Link key={e.id} href={`/playground/${e.slug}`}>
                  <Card className="flex h-full flex-col gap-2 p-4 transition hover:border-accent/50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-medium">{e.title}</div>
                      {passed.has(e.id) && <CheckCircle2 className="size-4 shrink-0 text-ok" />}
                    </div>
                    <p className="line-clamp-2 flex-1 text-xs text-dim">{e.objective}</p>
                    <div className="flex items-center gap-2 text-xs text-faint">
                      <DifficultyBadge value={e.difficulty} /> {e.kind === 'editor' ? 'Editor' : 'Terminal'}
                    </div>
                  </Card>
                </Link>
              ))}
          </div>
        </section>
      ))}
    </>
  )
}
