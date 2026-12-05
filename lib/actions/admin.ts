'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/database/prisma'
import { requireAdmin } from '@/lib/auth/session'
import { generate, AIUnavailableError } from '@/lib/ai/gemini'
import { CONTENT_KINDS, contentSystemPrompt } from '@/lib/ai/prompts'
import { parseYouTubeId } from '@/lib/video'

export type AdminResult = { ok: true; message?: string } | { ok: false; error: string }
const id = z.string().min(1).max(64)
const fail = (e: z.ZodError): AdminResult => ({ ok: false, error: e.issues[0]?.message ?? 'Invalid input.' })

export async function setPublished(kind: 'course' | 'lesson' | 'challengeDay' | 'lab' | 'project' | 'exercise' | 'quiz', targetId: string, published: boolean): Promise<AdminResult> {
  await requireAdmin()
  const where = { where: { id: id.parse(targetId) }, data: { published } }
  if (kind === 'course') await prisma.course.update(where)
  else if (kind === 'lesson') await prisma.lesson.update(where)
  else if (kind === 'challengeDay') await prisma.challengeDay.update(where)
  else if (kind === 'lab') await prisma.lab.update(where)
  else if (kind === 'project') await prisma.project.update(where)
  else if (kind === 'exercise') await prisma.playgroundExercise.update(where)
  else if (kind === 'quiz') await prisma.quiz.update(where)
  else return { ok: false, error: 'Unknown type.' }
  revalidatePath('/', 'layout')
  return { ok: true }
}

const lessonEdit = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().max(500),
  content: z.string().min(20, 'Lesson content is too short.').max(200000),
  durationMinutes: z.number().int().min(1).max(600),
})
export async function updateLesson(lessonId: string, input: unknown): Promise<AdminResult> {
  await requireAdmin()
  const p = lessonEdit.safeParse(input)
  if (!p.success) return fail(p.error)
  await prisma.lesson.update({ where: { id: id.parse(lessonId) }, data: { ...p.data, summary: p.data.summary || null } })
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Lesson saved.' }
}

const videoInput = z
  .object({
    title: z.string().trim().min(3).max(160),
    source: z.enum(['EXTERNAL_EMBED', 'AI_SCRIPT', 'AI_AUDIO', 'AI_RENDERED']),
    url: z.string().trim().max(500).optional(),
    channel: z.string().trim().max(120).optional(),
    script: z.string().max(100000).optional(),
    transcript: z.string().max(100000).optional(),
    verified: z.boolean(),
    lessonId: z.string().max(64).optional(),
    challengeDayId: z.string().max(64).optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.lessonId && !v.challengeDayId) ctx.addIssue({ code: 'custom', message: 'Attach the video to a lesson or a challenge day.' })
    if (v.source === 'AI_SCRIPT' && !v.script?.trim()) ctx.addIssue({ code: 'custom', message: 'An AI script needs the script text.' })
    if (v.source !== 'AI_SCRIPT' && !v.url?.startsWith('https://')) ctx.addIssue({ code: 'custom', message: 'Enter the full https:// URL.' })
  })
export async function addVideo(input: unknown): Promise<AdminResult> {
  const admin = await requireAdmin()
  const p = videoInput.safeParse(input)
  if (!p.success) return fail(p.error)
  const v = p.data
  let youtubeId: string | null = null
  if (v.source === 'EXTERNAL_EMBED') {
    youtubeId = parseYouTubeId(v.url!)
    if (!youtubeId && /youtu/.test(v.url!)) return { ok: false, error: 'That does not look like a valid YouTube video link.' }
  }
  await prisma.video.create({
    data: {
      title: v.title,
      source: v.source,
      url: v.source === 'AI_SCRIPT' ? null : v.url,
      youtubeId,
      channel: v.channel || null,
      script: v.script || null,
      transcript: v.transcript || null,
      verifiedAt: v.verified || v.source === 'AI_SCRIPT' ? new Date() : null,
      lessonId: v.lessonId || null,
      challengeDayId: v.challengeDayId || null,
    },
  })
  void admin
  revalidatePath('/', 'layout')
  return { ok: true, message: v.verified || v.source === 'AI_SCRIPT' ? 'Video added and visible to learners.' : 'Video added but hidden until you mark it verified.' }
}
export async function setVideoVerified(videoId: string, verified: boolean): Promise<AdminResult> {
  await requireAdmin()
  await prisma.video.update({ where: { id: id.parse(videoId) }, data: { verifiedAt: verified ? new Date() : null } })
  revalidatePath('/', 'layout')
  return { ok: true }
}
export async function deleteVideo(videoId: string): Promise<AdminResult> {
  await requireAdmin()
  await prisma.video.delete({ where: { id: id.parse(videoId) } })
  revalidatePath('/', 'layout')
  return { ok: true }
}

// ── Questions ──
const questionInput = z
  .object({
    courseId: id,
    type: z.enum(['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'FILL_BLANK', 'COMMAND', 'SCENARIO', 'CONFIG']),
    topic: z.string().trim().min(2).max(80),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
    prompt: z.string().trim().min(5).max(4000),
    codeSnippet: z.string().max(4000).optional(),
    codeLanguage: z.string().max(20).optional(),
    options: z.array(z.object({ text: z.string().trim().min(1).max(500), isCorrect: z.boolean() })).max(8),
    accepted: z.array(z.string().trim().min(1).max(300)).max(10),
    explanation: z.string().trim().min(5).max(4000),
  })
  .superRefine((q, ctx) => {
    const typed = q.type === 'FILL_BLANK' || q.type === 'COMMAND'
    if (typed && !q.accepted.length) ctx.addIssue({ code: 'custom', message: 'Add at least one accepted answer.' })
    if (!typed) {
      if (q.options.length < 2) ctx.addIssue({ code: 'custom', message: 'Add at least two options.' })
      const correct = q.options.filter((o) => o.isCorrect).length
      if (q.type === 'MULTI_SELECT' ? correct < 1 : correct !== 1) ctx.addIssue({ code: 'custom', message: q.type === 'MULTI_SELECT' ? 'Mark at least one correct option.' : 'Mark exactly one correct option.' })
    }
  })
export async function saveQuestion(input: unknown, questionId?: string): Promise<AdminResult> {
  await requireAdmin()
  const p = questionInput.safeParse(input)
  if (!p.success) return fail(p.error)
  const q = p.data
  const typed = q.type === 'FILL_BLANK' || q.type === 'COMMAND'
  const data = { type: q.type, topic: q.topic, difficulty: q.difficulty, prompt: q.prompt, codeSnippet: q.codeSnippet || null, codeLanguage: q.codeLanguage || null, acceptedAnswers: typed ? q.accepted : [], explanation: q.explanation, courseId: q.courseId }
  await prisma.$transaction(async (tx) => {
    const saved = questionId ? await tx.question.update({ where: { id: questionId }, data }) : await tx.question.create({ data: { ...data, key: `admin:${crypto.randomUUID()}` } })
    await tx.answer.deleteMany({ where: { questionId: saved.id } })
    if (!typed) await tx.answer.createMany({ data: q.options.map((o, i) => ({ questionId: saved.id, text: o.text, isCorrect: o.isCorrect, order: i })) })
    if (!questionId) {
      const course = await tx.course.findUniqueOrThrow({ where: { id: q.courseId } })
      const quiz = await tx.quiz.findUnique({ where: { slug: `course-${course.slug}` } })
      if (quiz) await tx.quizQuestion.create({ data: { quizId: quiz.id, questionId: saved.id, order: 999 } })
    }
  })
  revalidatePath('/admin/questions')
  return { ok: true, message: questionId ? 'Question updated.' : 'Question added to the course quiz bank.' }
}
export async function deleteQuestion(questionId: string): Promise<AdminResult> {
  await requireAdmin()
  await prisma.question.delete({ where: { id: id.parse(questionId) } })
  revalidatePath('/admin/questions')
  return { ok: true }
}

// ── Users ──
export async function setRole(userId: string, role: string): Promise<AdminResult> {
  const admin = await requireAdmin()
  const r = z.enum(['student', 'instructor', 'admin']).safeParse(role)
  if (!r.success) return { ok: false, error: 'Unknown role.' }
  if (userId === admin.id && r.data !== 'admin') return { ok: false, error: 'You cannot remove your own admin role.' }
  await prisma.user.update({ where: { id: id.parse(userId) }, data: { role: r.data } })
  revalidatePath('/admin/users')
  return { ok: true }
}

// ── AI content drafts ──
const draftInput = z.object({ kind: z.enum(Object.keys(CONTENT_KINDS) as [keyof typeof CONTENT_KINDS, ...(keyof typeof CONTENT_KINDS)[]]), lessonId: z.string().max(64).optional(), topic: z.string().trim().max(2000) })
export async function generateDraft(input: unknown): Promise<AdminResult> {
  const admin = await requireAdmin()
  const p = draftInput.safeParse(input)
  if (!p.success) return fail(p.error)
  const lesson = p.data.lessonId ? await prisma.lesson.findUnique({ where: { id: p.data.lessonId }, include: { module: { include: { course: true } } } }) : null
  if (!lesson && !p.data.topic) return { ok: false, error: 'Choose a lesson or describe a topic.' }
  const subject = lesson ? `the lesson "${lesson.title}" from the course "${lesson.module.course.title}". Lesson text:\n"""\n${lesson.content.slice(0, 12000)}\n"""` : `this topic: ${p.data.topic}`
  const prompt = `Write ${CONTENT_KINDS[p.data.kind]} for ${subject}${lesson && p.data.topic ? `\n\nExtra instructions from the admin: ${p.data.topic}` : ''}`
  try {
    const { text, model } = await generate(contentSystemPrompt(), prompt, 8192)
    const title = `${p.data.kind.replace(/_/g, ' ').toLowerCase()} — ${lesson?.title ?? p.data.topic.slice(0, 60)}`
    await prisma.aIContentDraft.create({ data: { kind: p.data.kind, title, prompt, content: text, model, lessonId: lesson?.id, createdById: admin.id } })
  } catch (e) {
    return { ok: false, error: e instanceof AIUnavailableError ? e.message : 'Generation failed. Try again.' }
  }
  revalidatePath('/admin/ai')
  return { ok: true, message: 'Draft created. Review it before approving.' }
}
export async function updateDraft(draftId: string, content: string): Promise<AdminResult> {
  await requireAdmin()
  const c = z.string().min(1).max(200000).safeParse(content)
  if (!c.success) return { ok: false, error: 'Draft is empty or too long.' }
  await prisma.aIContentDraft.update({ where: { id: id.parse(draftId) }, data: { content: c.data } })
  revalidatePath('/admin/ai')
  return { ok: true, message: 'Saved.' }
}
export async function setDraftStatus(draftId: string, status: 'APPROVED' | 'REJECTED' | 'DRAFT'): Promise<AdminResult> {
  await requireAdmin()
  await prisma.aIContentDraft.update({ where: { id: id.parse(draftId) }, data: { status: z.enum(['APPROVED', 'REJECTED', 'DRAFT']).parse(status) } })
  revalidatePath('/admin/ai')
  return { ok: true }
}
/**
 * Publishing attaches approved material to its lesson, labelled as AI-generated:
 * scripts/outlines/storyboards become an "AI-generated script (no video)" entry;
 * written material is appended to the lesson under a clearly marked heading.
 */
export async function publishDraft(draftId: string): Promise<AdminResult> {
  await requireAdmin()
  const d = await prisma.aIContentDraft.findUnique({ where: { id: id.parse(draftId) } })
  if (!d) return { ok: false, error: 'Draft not found.' }
  if (d.status !== 'APPROVED') return { ok: false, error: 'Approve the draft before publishing.' }
  if (!d.lessonId) return { ok: false, error: 'Only drafts linked to a lesson can be published to learners.' }
  const asScript = ['LECTURE_SCRIPT', 'VIDEO_OUTLINE', 'NARRATION_SCRIPT', 'STORYBOARD_PROMPTS', 'SUBTITLES'].includes(d.kind)
  if (asScript) {
    await prisma.video.create({ data: { title: d.title, source: 'AI_SCRIPT', script: d.content, verifiedAt: new Date(), lessonId: d.lessonId, order: 100 } })
  } else {
    const lesson = await prisma.lesson.findUniqueOrThrow({ where: { id: d.lessonId } })
    const heading = { TUTORIAL: 'Extra tutorial', LESSON_SUMMARY: 'Summary', QUIZ: 'Practice questions', ASSIGNMENT: 'Extra assignment', PRACTICAL_EXAMPLES: 'Practical examples' }[d.kind as string] ?? 'Extra material'
    await prisma.lesson.update({ where: { id: lesson.id }, data: { content: `${lesson.content}\n\n## ${heading} (AI-generated, reviewed by an admin)\n\n${d.content}` } })
  }
  await prisma.aIContentDraft.update({ where: { id: d.id }, data: { status: 'PUBLISHED' } })
  revalidatePath('/', 'layout')
  return { ok: true, message: asScript ? 'Published as an AI-generated script on the lesson.' : 'Appended to the lesson.' }
}
