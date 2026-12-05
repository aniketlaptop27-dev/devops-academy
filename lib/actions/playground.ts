'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { checkExercise } from '@/lib/services/playground'
import { MAX_INPUT } from '@/lib/playground/simulator'

const input = z.object({
  exerciseId: z.string().min(1).max(64),
  commands: z.array(z.string().max(MAX_INPUT)).max(300),
  editorText: z.string().max(20000).optional(),
})

export async function checkPlayground(exerciseId: string, commands: string[], editorText?: string) {
  const user = await requireUser()
  const p = input.safeParse({ exerciseId, commands, editorText })
  if (!p.success) return { passed: false, results: [{ passed: false, message: 'Input too long — reset the exercise and try again.' }] }
  const r = await checkExercise(prisma, user.id, p.data.exerciseId, p.data.commands, p.data.editorText)
  revalidatePath('/playground')
  return r
}
