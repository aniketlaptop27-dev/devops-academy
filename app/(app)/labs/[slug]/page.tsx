import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Sparkles } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { numbers, records, strings } from '@/lib/json'
import { Badge, ButtonLink, Card, DifficultyBadge, PageHeader, SectionTitle } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { CodeBlock } from '@/components/markdown/code-block'
import { BookmarkButton } from '@/components/learn/bookmark-button'
import { LabChecklist } from '@/components/learn/lab-checklist'

export const metadata: Metadata = { title: 'Lab' }

export default async function LabPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser()
  const lab = await prisma.lab.findUnique({ where: { slug: (await params).slug }, include: { exercises: { orderBy: { order: 'asc' } }, course: true } })
  if (!lab || !lab.published) notFound()
  const [completion, bookmark] = await Promise.all([
    prisma.labCompletion.findUnique({ where: { userId_labId: { userId: user.id, labId: lab.id } } }),
    prisma.bookmark.findUnique({ where: { userId_targetType_targetId: { userId: user.id, targetType: 'LAB', targetId: lab.id } } }),
  ])
  const errors = records<{ error: string; cause: string; fix: string }>(lab.commonErrors)
  return (
    <article className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow={<Link href="/labs" className="hover:text-ink">Labs · Lab {lab.number}</Link>}
        title={lab.title}
        description={lab.objective}
        actions={<BookmarkButton targetType="LAB" targetId={lab.id} initial={Boolean(bookmark)} />}
      />
      <div className="mb-8 flex flex-wrap items-center gap-2">
        <DifficultyBadge value={lab.difficulty} />
        {strings(lab.tools).map((t) => (
          <Badge key={t}>{t}</Badge>
        ))}
        {lab.course && (
          <Link href={`/courses/${lab.course.slug}`} className="text-xs text-accent hover:underline">
            Part of {lab.course.title}
          </Link>
        )}
      </div>

      <section className="mb-10">
        <SectionTitle>Prerequisites</SectionTitle>
        <ul className="list-disc space-y-1 pl-5 text-dim">
          {strings(lab.prerequisites).map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <section className="mb-10">
        <SectionTitle>Background</SectionTitle>
        <Markdown>{lab.theory}</Markdown>
      </section>

      <section className="mb-10">
        <SectionTitle>Steps</SectionTitle>
        <ol className="flex flex-col gap-6">
          {lab.exercises.map((ex, i) => (
            <li key={ex.id}>
              <Card className="p-5">
                <div className="mb-2 flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full bg-accent/15 font-mono text-sm text-accent">{i + 1}</span>
                  <h3 className="font-medium">{ex.title}</h3>
                </div>
                <Markdown className="text-[15px]">{ex.instruction}</Markdown>
                {strings(ex.commands).length > 0 && (
                  <CodeBlock language="bash">
                    <code>{strings(ex.commands).join('\n')}</code>
                  </CodeBlock>
                )}
                {ex.expectedOutput && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-dim">Expected output</summary>
                    <pre className="mt-2 overflow-x-auto rounded-md bg-surface-2 p-3 font-mono text-xs text-dim">{ex.expectedOutput}</pre>
                  </details>
                )}
                {ex.hint && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-dim">Hint</summary>
                    <p className="mt-2 text-sm text-dim">{ex.hint}</p>
                  </details>
                )}
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {lab.expectedOutput && (
        <section className="mb-10">
          <SectionTitle>What success looks like</SectionTitle>
          <Markdown>{lab.expectedOutput}</Markdown>
        </section>
      )}

      {errors.length > 0 && (
        <section className="mb-10">
          <SectionTitle>Common errors</SectionTitle>
          <div className="flex flex-col gap-3">
            {errors.map((e) => (
              <Card key={e.error} className="p-4 text-sm">
                <code className="font-mono text-bad">{e.error}</code>
                <p className="mt-2 text-dim">
                  <span className="font-medium text-ink">Cause: </span>
                  {e.cause}
                </p>
                <p className="mt-1 text-dim">
                  <span className="font-medium text-ink">Fix: </span>
                  {e.fix}
                </p>
              </Card>
            ))}
          </div>
        </section>
      )}

      {lab.troubleshooting && (
        <section className="mb-10">
          <SectionTitle>Troubleshooting</SectionTitle>
          <Markdown>{lab.troubleshooting}</Markdown>
          <ButtonLink href="/mentor" variant="secondary" size="sm" className="mt-3">
            <Sparkles className="size-4" /> Still stuck? Ask the AI mentor
          </ButtonLink>
        </section>
      )}

      {lab.submission && (
        <section className="mb-10">
          <SectionTitle>Submission</SectionTitle>
          <Markdown>{lab.submission}</Markdown>
        </section>
      )}

      <section className="mb-10">
        <SectionTitle>Checklist</SectionTitle>
        <LabChecklist labId={lab.id} items={strings(lab.checklist)} initial={numbers(completion?.checklistDone ?? [])} />
      </section>
    </article>
  )
}
