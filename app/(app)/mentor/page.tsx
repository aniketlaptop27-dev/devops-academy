import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Trash2 } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { aiConfigured } from '@/lib/ai/gemini'
import { aiQuota } from '@/lib/ai/rate-limit'
import { deleteConversation } from '@/lib/actions/mentor'
import { MentorChat } from '@/components/mentor/chat'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'AI Mentor' }

export default async function MentorPage({ searchParams }: { searchParams: Promise<{ c?: string; lesson?: string; action?: string }> }) {
  const user = await requireUser()
  const sp = await searchParams
  const [conversations, quota] = await Promise.all([prisma.aIConversation.findMany({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' }, take: 50 }), aiQuota(prisma, user.id)])
  const current = sp.c ? await prisma.aIConversation.findUnique({ where: { id: sp.c }, include: { messages: { orderBy: { createdAt: 'asc' } }, lesson: true } }) : null
  const conv = current?.userId === user.id ? current : null
  const lesson = conv?.lesson ?? (sp.lesson ? await prisma.lesson.findUnique({ where: { id: sp.lesson } }) : null)
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="hidden flex-col gap-1 lg:flex">
        <Link href="/mentor" className="mb-2 flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm hover:border-accent/50">
          <Plus className="size-4" /> New conversation
        </Link>
        <div className="mb-1 px-1 text-xs uppercase tracking-wider text-faint">History</div>
        {conversations.map((c) => (
          <div key={c.id} className={cn('group flex items-center rounded-md', c.id === conv?.id ? 'bg-surface-2' : 'hover:bg-surface-2/60')}>
            <Link href={`/mentor?c=${c.id}`} className="min-w-0 flex-1 truncate px-3 py-1.5 text-sm text-dim">
              {c.title}
            </Link>
            <form action={deleteConversation.bind(null, c.id)}>
              <button type="submit" className="hidden p-1.5 text-faint group-hover:block hover:text-bad" aria-label={`Delete ${c.title}`}>
                <Trash2 className="size-3.5" />
              </button>
            </form>
          </div>
        ))}
        {!conversations.length && <p className="px-1 text-xs text-faint">No conversations yet.</p>}
      </aside>
      <MentorChat
        key={conv?.id ?? `new-${lesson?.id ?? ''}-${sp.action ?? ''}`}
        conversationId={conv?.id}
        initial={(conv?.messages ?? []).map((m) => ({ role: m.role, content: m.content }))}
        lesson={lesson ? { id: lesson.id, title: lesson.title } : null}
        mode={conv?.mode ?? 'BEGINNER'}
        configured={aiConfigured()}
        remaining={quota.remaining}
        initialAction={sp.action}
      />
    </div>
  )
}
