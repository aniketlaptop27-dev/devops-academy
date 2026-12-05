import { describe, expect, it } from 'vitest'
import { loadContent } from '@/lib/content/load'

describe('authored content', () => {
  const content = loadContent()

  it('has all 15 curriculum courses with unique slugs', () => {
    expect(content.courses).toHaveLength(15)
    expect(new Set(content.courses.map((c) => c.slug)).size).toBe(15)
  })

  it('has challenge days 1–30 in four weeks, with assessments on days 7, 14, 21 and 30', () => {
    expect(content.days.map((d) => d.dayNumber)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    expect(content.days.filter((d) => d.isAssessment).map((d) => d.dayNumber)).toEqual([7, 14, 21, 30])
  })

  it('has the ten achievements from the spec', () => {
    expect(content.achievements).toHaveLength(10)
  })
})
