import { describe, expect, it } from 'vitest'
import { loadContent } from '@/lib/content/load'
import { validate } from '@/lib/playground/validate'

/**
 * Every playground exercise ships with a solution (expectedCommand). Replaying it through the
 * simulator must pass every validation rule, and an untouched exercise must not pass.
 */
const content = loadContent()
const exercises = content.playground.flatMap((f) => f.exercises.map((e) => ({ ...e, category: f.category })))

describe('playground exercises are solvable', () => {
  it('has at least three exercises in each of the ten categories', () => {
    expect(content.playground).toHaveLength(10)
    for (const f of content.playground) expect(f.exercises.length).toBeGreaterThanOrEqual(3)
  })
  for (const e of exercises) {
    it(`${e.category} / ${e.slug}`, () => {
      expect(e.expectedCommand, 'exercise needs a solution').toBeTruthy()
      const editor = e.kind === 'editor'
      const solved = editor ? validate(e.initialState, [], e.validation, e.expectedCommand) : validate(e.initialState, e.expectedCommand!.split('\n'), e.validation)
      expect(solved.results.filter((r) => !r.passed).map((r) => r.message)).toEqual([])
      const untouched = validate(e.initialState, [], e.validation, editor ? (e.starterCode ?? '') : undefined)
      expect(untouched.passed).toBe(false)
    })
  }
})
