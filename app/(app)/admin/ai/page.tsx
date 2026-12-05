import type { Metadata } from 'next'
import { prisma } from '@/lib/database/prisma'
import { aiConfigured } from '@/lib/ai/gemini'
import { CONTENT_KINDS } from '@/lib/ai/prompts'
import { Callout, Card, PageHeader, SectionTitle } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { DraftCard, GenerateForm } from '@/components/admin/ai-drafts'

export const metadata: Metadata = { title: 'Admin · AI content' }

export default async function AdminAI() {
  const [drafts, lessons] = await Promise.all([
    prisma.aIContentDraft.findMany({ orderBy: { createdAt: 'desc' }, take: 50, include: { lesson: { select: { title: true } } } }),
    prisma.lesson.findMany({ orderBy: [{ module: { course: { order: 'asc' } } }, { module: { order: 'asc' } }, { order: 'asc' }], select: { id: true, title: true, module: { select: { course: { select: { title: true } } } } } }),
  ])
  return (
    <>
      <PageHeader eyebrow="Admin" title="AI content studio" description="Generate lecture scripts, outlines, tutorials, summaries, quizzes, assignments and storyboards with Gemini. Nothing reaches learners until you approve and publish it." />
      <AdminNav active="/admin/ai" />
      <Callout tone="warn" className="mb-6" title="What this does — and does not — produce">
        Gemini generates <strong>text</strong>: scripts, outlines, subtitles and storyboard prompts. It does not record audio or render video. Published scripts appear on the lesson labelled “AI-generated script (no video)”. If you later produce audio or video from a script yourself, add the file URL under the lesson’s videos as “AI-generated audio” or “AI-rendered video”.
      </Callout>
      <Card className="mb-10 p-5">
        <GenerateForm kinds={CONTENT_KINDS} configured={aiConfigured()} lessons={lessons.map((l) => ({ id: l.id, label: `${l.module.course.title} — ${l.title}` }))} />
      </Card>
      <SectionTitle>Drafts</SectionTitle>
      <div className="flex flex-col gap-3">
        {drafts.map((d) => (
          <DraftCard key={d.id} d={{ id: d.id, kind: d.kind, status: d.status, title: d.title, content: d.content, model: d.model, lesson: d.lesson?.title ?? null, createdAt: d.createdAt.toISOString() }} />
        ))}
        {!drafts.length && <p className="text-sm text-dim">No drafts yet.</p>}
      </div>
    </>
  )
}
