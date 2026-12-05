import { describe, expect, it } from 'vitest'
import { draw, grade, isCorrect, isOvertime, normalizeAnswer, type GradableQuestion } from '@/lib/quiz/grade'
import { dayAccess, isDayComplete, nextDay, weeklyProgress, type DayState } from '@/lib/challenge/rules'
import { dailyMinutes, streaks } from '@/lib/progress/streak'
import { meets } from '@/lib/progress/achievements'

const q = (type: GradableQuestion['type'], over: Partial<GradableQuestion> = {}): GradableQuestion => ({
  id: type,
  type,
  points: 1,
  acceptedAnswers: [],
  answers: [
    { id: 'a', isCorrect: true },
    { id: 'b', isCorrect: false },
    { id: 'c', isCorrect: type === 'MULTI_SELECT' },
  ],
  ...over,
})

describe('quiz grading', () => {
  it('grades single-choice questions', () => {
    expect(isCorrect(q('MCQ'), 'a')).toBe(true)
    expect(isCorrect(q('MCQ'), 'b')).toBe(false)
    expect(isCorrect(q('MCQ'), ['a', 'b'])).toBe(false)
    expect(isCorrect(q('TRUE_FALSE'), 'a')).toBe(true)
  })
  it('requires the exact set for multi-select', () => {
    expect(isCorrect(q('MULTI_SELECT'), ['c', 'a'])).toBe(true)
    expect(isCorrect(q('MULTI_SELECT'), ['a'])).toBe(false)
    expect(isCorrect(q('MULTI_SELECT'), ['a', 'b', 'c'])).toBe(false)
  })
  it('ignores answer ids that do not belong to the question', () => {
    expect(isCorrect(q('MCQ'), 'forged-id')).toBe(false)
  })
  it('normalises typed commands but keeps them case-sensitive', () => {
    const cmd = q('COMMAND', { acceptedAnswers: ['ls -la', 'ls -al'], answers: [] })
    expect(isCorrect(cmd, '  $ ls   -la ')).toBe(true)
    expect(isCorrect(cmd, 'sudo ls -al')).toBe(true)
    expect(isCorrect(cmd, 'LS -LA')).toBe(false)
    expect(normalizeAnswer('  Docker  Compose ', 'FILL_BLANK')).toBe('docker compose')
  })
  it('scores, computes percent and pass/fail', () => {
    const qs = [q('MCQ'), q('MULTI_SELECT'), q('COMMAND', { acceptedAnswers: ['pwd'], answers: [] })]
    const r = grade(qs, { MCQ: 'a', MULTI_SELECT: ['a'], COMMAND: 'pwd' }, 70)
    expect(r).toMatchObject({ score: 2, maxScore: 3, percent: 67, passed: false })
  })
  it('draws a subset and flags overtime with a grace period', () => {
    expect(draw([1, 2, 3, 4, 5], 3, true)).toHaveLength(3)
    const start = new Date('2026-01-01T00:00:00Z')
    expect(isOvertime(start, 600, new Date('2026-01-01T00:10:20Z'))).toBe(false)
    expect(isOvertime(start, 600, new Date('2026-01-01T00:11:00Z'))).toBe(true)
    expect(isOvertime(start, null, new Date('2027-01-01'))).toBe(false)
  })
})

describe('challenge rules', () => {
  const days: DayState[] = Array.from({ length: 30 }, (_, i) => ({ dayNumber: i + 1, published: i < 28, completed: i < 2 }))
  it('opens any published day in flexible mode', () => {
    expect(dayAccess(10, 'FLEXIBLE', days).open).toBe(true)
  })
  it('requires earlier days in sequential mode', () => {
    expect(dayAccess(3, 'SEQUENTIAL', days).open).toBe(true)
    const r = dayAccess(5, 'SEQUENTIAL', days)
    expect(r.open).toBe(false)
    expect(!r.open && r.reason).toMatch(/Day 3/)
  })
  it('keeps unpublished days closed as planned content and respects pause', () => {
    const r = dayAccess(29, 'FLEXIBLE', days)
    expect(!r.open && r.reason).toMatch(/Planned content/)
    expect(dayAccess(1, 'FLEXIBLE', days, 'PAUSED').open).toBe(false)
  })
  it('finds the next day and weekly percentages', () => {
    expect(nextDay([...days])).toBe(3)
    expect(weeklyProgress(days)[0]).toEqual({ week: 1, done: 2, total: 7, percent: 29 })
  })
  it('completes a day only with the full checklist and a passed quiz', () => {
    expect(isDayComplete(3, [0, 1, 2], true, true)).toBe(true)
    expect(isDayComplete(3, [0, 1, 1], false, false)).toBe(false)
    expect(isDayComplete(3, [0, 1, 2], true, false)).toBe(false)
    expect(isDayComplete(2, [0, 1, 7], false, false)).toBe(true)
  })
})

describe('streaks', () => {
  const now = new Date('2026-03-10T15:00:00Z')
  const d = (s: string) => new Date(s + 'T10:00:00Z')
  it('counts the current and longest streaks', () => {
    const r = streaks([d('2026-03-01'), d('2026-03-02'), d('2026-03-03'), d('2026-03-08'), d('2026-03-09'), d('2026-03-10'), d('2026-03-10')], now)
    expect(r).toEqual({ current: 3, longest: 3, activeDays: 6 })
  })
  it('keeps a streak alive until the end of today', () => {
    expect(streaks([d('2026-03-08'), d('2026-03-09')], now).current).toBe(2)
    expect(streaks([d('2026-03-07')], now).current).toBe(0)
  })
  it('buckets minutes by day', () => {
    const r = dailyMinutes([{ createdAt: d('2026-03-10'), minutes: 20 }, { createdAt: d('2026-03-10'), minutes: 5 }], 3, now)
    expect(r).toEqual([{ date: '2026-03-08', minutes: 0 }, { date: '2026-03-09', minutes: 0 }, { date: '2026-03-10', minutes: 25 }])
  })
})

describe('achievements', () => {
  const facts = { completedCourses: new Set(['terraform']), projectsCompleted: 3, challengeCompleted: false }
  it('evaluates each criteria type', () => {
    expect(meets({ type: 'courseCompleted', course: 'terraform' }, facts)).toBe(true)
    expect(meets({ type: 'coursesCompleted', courses: ['terraform', 'ansible'] }, facts)).toBe(false)
    expect(meets({ type: 'projectsCompleted', count: 3 }, facts)).toBe(true)
    expect(meets({ type: 'challengeCompleted' }, facts)).toBe(false)
  })
})
