import type { PrismaClient } from '@/lib/generated/prisma/client'
import { validate } from '@/lib/playground/validate'
import { initialStateSchema, validationRuleSchema } from '@/lib/validation/content'
import { z } from 'zod'
import { recordActivity } from './progress'

export async function checkExercise(db: PrismaClient, userId: string, exerciseId: string, commands: string[], editorText?: string) {
  const ex = await db.playgroundExercise.findUnique({ where: { id: exerciseId } })
  if (!ex || !ex.published) throw new Error('Exercise not found.')
  const rules = z.array(validationRuleSchema).parse(ex.validation)
  const initial = ex.initialState ? initialStateSchema.parse(ex.initialState) : undefined
  const { passed, results } = validate(initial, commands, rules, editorText)
  const prior = await db.playgroundAttempt.findFirst({ where: { userId, exerciseId, passed: true } })
  await db.playgroundAttempt.create({ data: { userId, exerciseId, passed, commands: commands.slice(0, 300) } })
  if (passed && !prior) await recordActivity(db, userId, 'PLAYGROUND_EXERCISE_PASSED', `Passed playground: ${ex.title}`, 10, ex.id)
  return { passed, results: results.map((r) => ({ passed: r.passed, message: r.message })) }
}
