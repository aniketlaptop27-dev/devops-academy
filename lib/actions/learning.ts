'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { setLessonComplete } from '@/lib/services/progress'
import * as challenge from '@/lib/services/challenge'
import { recordActivity, evaluateAchievements } from '@/lib/services/progress'

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string }

const id = z.string().min(1).max(64)

export async function toggleLessonComplete(lessonId: string, complete: boolean): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = z.object({ lessonId: id, complete: z.boolean() }).safeParse({ lessonId, complete })
  if (!parsed.success) return { ok: false, error: 'Invalid request.' }
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: true } } } })
  if (!lesson?.published) return { ok: false, error: 'Lesson not found.' }
  const p = await setLessonComplete(prisma, user.id, lessonId, complete)
  revalidatePath(`/courses/${lesson.module.course.slug}`)
  revalidatePath('/dashboard')
  return { ok: true, message: p.percent === 100 ? 'Course complete — your certificate is ready in Achievements.' : undefined }
}

const target = z.enum(['LESSON', 'CHALLENGE_DAY', 'LAB', 'PROJECT', 'PLAYGROUND_EXERCISE', 'INTERVIEW_QUESTION'])
export async function toggleBookmark(targetType: string, targetId: string): Promise<{ bookmarked: boolean }> {
  const user = await requireUser()
  const p = z.object({ targetType: target, targetId: id }).parse({ targetType, targetId })
  const key = { userId_targetType_targetId: { userId: user.id, targetType: p.targetType, targetId: p.targetId } }
  const existing = await prisma.bookmark.findUnique({ where: key })
  if (existing) await prisma.bookmark.delete({ where: key })
  else await prisma.bookmark.create({ data: { userId: user.id, targetType: p.targetType, targetId: p.targetId } })
  revalidatePath('/notes')
  return { bookmarked: !existing }
}

// ── Challenge ──
const mode = z.enum(['SEQUENTIAL', 'FLEXIBLE'])
export async function startChallenge(m: string): Promise<ActionResult> {
  const user = await requireUser()
  await challenge.start(prisma, user.id, mode.parse(m))
  revalidatePath('/challenge')
  return { ok: true }
}
export async function challengeControl(action: 'pause' | 'resume' | 'restart' | 'mode', value?: string): Promise<ActionResult> {
  const user = await requireUser()
  const e = await challenge.getEnrollment(prisma, user.id)
  if (!e) return { ok: false, error: 'Start the challenge first.' }
  if (action === 'pause') await challenge.pause(prisma, user.id)
  else if (action === 'resume') await challenge.resume(prisma, user.id)
  else if (action === 'restart') await challenge.restart(prisma, user.id)
  else if (action === 'mode') await challenge.setMode(prisma, user.id, mode.parse(value))
  else return { ok: false, error: 'Unknown action.' }
  revalidatePath('/challenge', 'layout')
  return { ok: true }
}
export async function saveDayChecklist(dayNumber: number, done: number[]): Promise<ActionResult & { complete?: boolean; hasQuiz?: boolean; quizPassed?: boolean }> {
  const user = await requireUser()
  const p = z.object({ dayNumber: z.number().int().min(1).max(30), done: z.array(z.number().int().min(0).max(50)).max(50) }).safeParse({ dayNumber, done })
  if (!p.success) return { ok: false, error: 'Invalid request.' }
  try {
    const r = await challenge.updateChecklist(prisma, user.id, p.data.dayNumber, p.data.done)
    revalidatePath('/challenge', 'layout')
    revalidatePath('/dashboard')
    return { ok: true, ...r }
  } catch (e) {
    return { ok: false, error: e instanceof challenge.ChallengeError ? e.message : 'Could not save progress.' }
  }
}

// ── Labs & projects ──
export async function saveLabChecklist(labId: string, done: number[]): Promise<ActionResult & { complete?: boolean }> {
  const user = await requireUser()
  const p = z.object({ labId: id, done: z.array(z.number().int().min(0).max(50)).max(50) }).safeParse({ labId, done })
  if (!p.success) return { ok: false, error: 'Invalid request.' }
  const lab = await prisma.lab.findUnique({ where: { id: labId } })
  if (!lab?.published) return { ok: false, error: 'Lab not found.' }
  const total = (lab.checklist as unknown[]).length
  const clean = [...new Set(p.data.done.filter((i) => i < total))]
  const complete = clean.length === total
  const before = await prisma.labCompletion.findUnique({ where: { userId_labId: { userId: user.id, labId } } })
  await prisma.labCompletion.upsert({
    where: { userId_labId: { userId: user.id, labId } },
    create: { userId: user.id, labId, checklistDone: clean, completedAt: complete ? new Date() : null },
    update: { checklistDone: clean, completedAt: complete ? (before?.completedAt ?? new Date()) : null },
  })
  if (complete && !before?.completedAt) await recordActivity(prisma, user.id, 'LAB_COMPLETED', `Completed lab: ${lab.title}`, 45, lab.id)
  revalidatePath('/labs')
  return { ok: true, complete }
}

export async function setProjectComplete(projectId: string, complete: boolean, repoUrl?: string): Promise<ActionResult> {
  const user = await requireUser()
  const p = z
    .object({ projectId: id, complete: z.boolean(), repoUrl: z.union([z.literal(''), z.string().url().max(300).refine((u) => u.startsWith('https://'), 'Use an https:// link')]).optional() })
    .safeParse({ projectId, complete, repoUrl })
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? 'Invalid request.' }
  const project = await prisma.project.findUnique({ where: { id: projectId } })
  if (!project?.published) return { ok: false, error: 'Project not found.' }
  const before = await prisma.projectCompletion.findUnique({ where: { userId_projectId: { userId: user.id, projectId } } })
  if (!complete) {
    if (before) await prisma.projectCompletion.delete({ where: { id: before.id } })
  } else {
    await prisma.projectCompletion.upsert({
      where: { userId_projectId: { userId: user.id, projectId } },
      create: { userId: user.id, projectId, repoUrl: p.data.repoUrl || null, completedAt: new Date() },
      update: { repoUrl: p.data.repoUrl || null, completedAt: before?.completedAt ?? new Date() },
    })
    if (!before) await recordActivity(prisma, user.id, 'PROJECT_COMPLETED', `Completed project: ${project.title}`, project.estimatedHours * 60, project.id)
    await evaluateAchievements(prisma, user.id)
  }
  revalidatePath('/projects')
  return { ok: true }
}

// ── Notes ──
const noteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  body: z.string().trim().min(1, 'Note is empty').max(20000),
  kind: z.enum(['NOTE', 'COMMAND', 'SNIPPET']),
  language: z.string().max(30).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10),
  courseId: z.string().max(64).optional(),
  lessonId: z.string().max(64).optional(),
})
export async function saveNote(input: unknown, noteId?: string): Promise<ActionResult> {
  const user = await requireUser()
  const p = noteSchema.safeParse(input)
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? 'Invalid note.' }
  const data = { ...p.data, courseId: p.data.courseId || null, lessonId: p.data.lessonId || null, language: p.data.language || null }
  if (noteId) {
    const n = await prisma.personalNote.findUnique({ where: { id: noteId } })
    if (!n || n.userId !== user.id) return { ok: false, error: 'Note not found.' }
    await prisma.personalNote.update({ where: { id: noteId }, data })
  } else await prisma.personalNote.create({ data: { ...data, userId: user.id } })
  revalidatePath('/notes')
  return { ok: true }
}
export async function deleteNote(noteId: string): Promise<ActionResult> {
  const user = await requireUser()
  const n = await prisma.personalNote.findUnique({ where: { id: noteId } })
  if (!n || n.userId !== user.id) return { ok: false, error: 'Note not found.' }
  await prisma.personalNote.delete({ where: { id: noteId } })
  revalidatePath('/notes')
  return { ok: true }
}

export async function logStudySession(minutes: number, label: string): Promise<ActionResult> {
  const user = await requireUser()
  const p = z.object({ minutes: z.number().int().min(5).max(480), label: z.string().trim().min(1).max(120) }).safeParse({ minutes, label })
  if (!p.success) return { ok: false, error: 'Enter 5–480 minutes and a short description.' }
  await recordActivity(prisma, user.id, 'STUDY_SESSION', p.data.label, p.data.minutes)
  revalidatePath('/dashboard')
  return { ok: true }
}

export async function updateProfileName(name: string): Promise<ActionResult> {
  const user = await requireUser()
  const p = z.string().trim().min(2).max(80).safeParse(name)
  if (!p.success) return { ok: false, error: 'Name must be 2–80 characters.' }
  await prisma.user.update({ where: { id: user.id }, data: { name: p.data } })
  revalidatePath('/', 'layout')
  return { ok: true }
}

