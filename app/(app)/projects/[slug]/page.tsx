import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Clock } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { records, strings } from '@/lib/json'
import { Badge, Card, DifficultyBadge, PageHeader, SectionTitle } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { Mermaid } from '@/components/markdown/mermaid'
import { BookmarkButton } from '@/components/learn/bookmark-button'
import { ProjectCompleteForm } from '@/components/projects/complete-form'

export const metadata: Metadata = { title: 'Project' }

const TOC = [
  ['overview', 'Overview'],
  ['architecture', 'Architecture'],
  ['structure', 'Folder structure'],
  ['files', 'Files'],
  ['steps', 'Build steps'],
  ['testing', 'Testing'],
  ['troubleshooting', 'Troubleshooting'],
  ['readme', 'README template'],
  ['interview', 'Interview questions'],
  ['complete', 'Mark complete'],
] as const

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser()
  const p = await prisma.project.findUnique({ where: { slug: (await params).slug } })
  if (!p || !p.published) notFound()
  const [completion, bookmark] = await Promise.all([
    prisma.projectCompletion.findUnique({ where: { userId_projectId: { userId: user.id, projectId: p.id } } }),
    prisma.bookmark.findUnique({ where: { userId_targetType_targetId: { userId: user.id, targetType: 'PROJECT', targetId: p.id } } }),
  ])
  const files = records<{ path: string; language: string; content: string }>(p.files)
  const questions = records<{ question: string; answer: string }>(p.interviewQuestions)
  return (
    <div className="grid gap-10 lg:grid-cols-[180px_1fr]">
      <nav className="sticky top-20 hidden h-fit flex-col gap-1 text-sm lg:flex" aria-label="Sections">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded px-2 py-1 text-dim hover:bg-surface-2 hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      <article className="min-w-0 max-w-3xl">
        <PageHeader eyebrow={<Link href="/projects" className="hover:text-ink">Projects · Project {p.number}</Link>} title={p.title} description={p.useCase} actions={<BookmarkButton targetType="PROJECT" targetId={p.id} initial={Boolean(bookmark)} />} />
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <DifficultyBadge value={p.difficulty} />
          <Badge>
            <Clock className="size-3" /> ~{p.estimatedHours} hours
          </Badge>
          {completion && <Badge tone="ok">Completed</Badge>}
          {strings(p.techStack).map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
        <section id="overview" className="mb-10 scroll-mt-20">
          <SectionTitle>Overview</SectionTitle>
          <Markdown>{p.overview}</Markdown>
          <div className="mt-4 text-sm">
            <span className="font-medium">Prerequisites: </span>
            <span className="text-dim">{strings(p.prerequisites).join(', ')}</span>
          </div>
        </section>
        {p.architectureMermaid && (
          <section id="architecture" className="mb-10 scroll-mt-20">
            <SectionTitle>Architecture</SectionTitle>
            <Mermaid chart={p.architectureMermaid} />
          </section>
        )}
        {p.folderStructure && (
          <section id="structure" className="mb-10 scroll-mt-20">
            <SectionTitle>Folder structure</SectionTitle>
            <Markdown>{'```text\n' + p.folderStructure + '\n```'}</Markdown>
          </section>
        )}
        {files.length > 0 && (
          <section id="files" className="mb-10 scroll-mt-20">
            <SectionTitle>Files</SectionTitle>
            {files.map((f) => (
              <div key={f.path} className="mb-2">
                <div className="font-mono text-sm text-accent">{f.path}</div>
                <Markdown>{'```' + f.language + '\n' + f.content.replace(/\n$/, '') + '\n```'}</Markdown>
              </div>
            ))}
          </section>
        )}
        <section id="steps" className="mb-10 scroll-mt-20">
          <SectionTitle>Build steps</SectionTitle>
          <Markdown>{p.steps}</Markdown>
        </section>
        {p.testing && (
          <section id="testing" className="mb-10 scroll-mt-20">
            <SectionTitle>Testing</SectionTitle>
            <Markdown>{p.testing}</Markdown>
          </section>
        )}
        {p.troubleshooting && (
          <section id="troubleshooting" className="mb-10 scroll-mt-20">
            <SectionTitle>Troubleshooting</SectionTitle>
            <Markdown>{p.troubleshooting}</Markdown>
          </section>
        )}
        {p.readmeTemplate && (
          <section id="readme" className="mb-10 scroll-mt-20">
            <SectionTitle>README template</SectionTitle>
            <Markdown>{'~~~~markdown\n' + p.readmeTemplate + '\n~~~~'}</Markdown>
          </section>
        )}
        {questions.length > 0 && (
          <section id="interview" className="mb-10 scroll-mt-20">
            <SectionTitle>Interview questions about this project</SectionTitle>
            <div className="flex flex-col gap-2">
              {questions.map((q) => (
                <details key={q.question} className="rounded-lg border border-line bg-surface p-4">
                  <summary className="cursor-pointer font-medium">{q.question}</summary>
                  <Markdown className="mt-3 text-sm">{q.answer}</Markdown>
                </details>
              ))}
            </div>
          </section>
        )}
        <section id="complete" className="scroll-mt-20">
          <SectionTitle>Mark complete</SectionTitle>
          <Card className="p-5">
            <ProjectCompleteForm projectId={p.id} done={Boolean(completion)} repoUrl={completion?.repoUrl ?? null} />
          </Card>
        </section>
      </article>
    </div>
  )
}
