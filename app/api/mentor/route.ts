import { z } from 'zod'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/database/prisma'
import { aiConfigured, AIUnavailableError, streamChat, type ChatTurn } from '@/lib/ai/gemini'
import { ACTIONS, mentorSystemPrompt } from '@/lib/ai/prompts'
import { aiQuota } from '@/lib/ai/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const body = z.object({
  conversationId: z.string().max(64).optional(),
  message: z.string().trim().min(1).max(8000),
  mode: z.enum(['BEGINNER', 'PROFESSIONAL']).default('BEGINNER'),
  lessonId: z.string().max(64).optional(),
  action: z.enum(Object.keys(ACTIONS) as [keyof typeof ACTIONS, ...(keyof typeof ACTIONS)[]]).optional(),
})

const json = (status: number, error: string) => Response.json({ error }, { status })

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return json(401, 'Please sign in.')
  const userId = session.user.id
  const parsed = body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json(400, 'Message must be 1–8000 characters.')
  const { message, mode, lessonId, action } = parsed.data
  if (!aiConfigured()) return json(503, 'The AI mentor is not set up yet. Add your GEMINI_API_KEY to the .env file and restart the app (see README).')
  const quota = await aiQuota(prisma, userId)
  if (quota.remaining <= 0) return json(429, `You have used ${quota.limit} messages in the last hour. Please wait a little and try again.`)

  let conversation = parsed.data.conversationId ? await prisma.aIConversation.findUnique({ where: { id: parsed.data.conversationId } }) : null
  if (conversation && conversation.userId !== userId) return json(404, 'Conversation not found.')
  const lesson = lessonId || conversation?.lessonId ? await prisma.lesson.findUnique({ where: { id: (lessonId || conversation?.lessonId)! }, include: { module: { include: { course: true } } } }) : null
  if (!conversation) {
    conversation = await prisma.aIConversation.create({ data: { userId, mode, lessonId: lesson?.id, title: message.slice(0, 60) + (message.length > 60 ? '…' : '') } })
  } else if (conversation.mode !== mode) {
    conversation = await prisma.aIConversation.update({ where: { id: conversation.id }, data: { mode } })
  }
  const userText = action ? `${ACTIONS[action]}\n\n${message}` : message
  await prisma.aIMessage.create({ data: { conversationId: conversation.id, role: 'USER', content: userText } })

  const history = await prisma.aIMessage.findMany({ where: { conversationId: conversation.id }, orderBy: { createdAt: 'desc' }, take: 20 })
  const turns: ChatTurn[] = history.reverse().map((m) => ({ role: m.role === 'USER' ? 'user' : 'model', text: m.content }))
  const system = mentorSystemPrompt(mode, lesson ? { course: lesson.module.course.title, title: lesson.title, content: lesson.content } : null)
  const conversationId = conversation.id
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = ''
      try {
        const gen = streamChat(system, turns, { signal: req.signal })
        let step = await gen.next()
        while (!step.done) {
          full += step.value
          controller.enqueue(encoder.encode(step.value))
          step = await gen.next()
        }
        await prisma.aIMessage.create({ data: { conversationId, role: 'ASSISTANT', content: full || '(empty response)', model: step.value.model, tokensIn: step.value.tokensIn, tokensOut: step.value.tokensOut } })
        await prisma.aIConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } })
      } catch (e) {
        const msg = e instanceof AIUnavailableError ? e.message : 'The AI mentor could not answer right now. Please try again.'
        if (!(e instanceof Error && e.name === 'AbortError')) {
          controller.enqueue(encoder.encode(`${full ? '\n\n' : ''}⚠️ ${msg}`))
          if (full) await prisma.aIMessage.create({ data: { conversationId, role: 'ASSISTANT', content: full } }).catch(() => undefined)
        }
      } finally {
        controller.close()
      }
    },
  })
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-conversation-id': conversationId, 'x-ai-remaining': String(quota.remaining - 1) } })
}
