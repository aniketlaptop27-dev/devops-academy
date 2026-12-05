/** Pure rules for the 30-Day DevOps Challenge. Days are relative (1–30), never calendar dates. */

export type Mode = 'SEQUENTIAL' | 'FLEXIBLE'
export const TOTAL_DAYS = 30

export interface DayState {
  dayNumber: number
  published: boolean
  completed: boolean
}

export type Access = { open: true } | { open: false; reason: string }

/**
 * Sequential mode: a day opens once every earlier day is complete.
 * Flexible mode: any published day is open.
 * Unpublished days are always closed and labelled as planned content.
 */
export function dayAccess(day: number, mode: Mode, days: DayState[], status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' = 'ACTIVE'): Access {
  const d = days.find((x) => x.dayNumber === day)
  if (!d) return { open: false, reason: 'This day does not exist.' }
  if (!d.published) return { open: false, reason: 'Planned content — this day has not been published yet.' }
  if (status === 'PAUSED') return { open: false, reason: 'Your challenge is paused. Resume it to continue.' }
  if (mode === 'FLEXIBLE') return { open: true }
  const blocker = days.filter((x) => x.dayNumber < day).sort((a, b) => a.dayNumber - b.dayNumber).find((x) => !x.completed)
  return blocker ? { open: false, reason: `Sequential mode: complete Day ${blocker.dayNumber} first.` } : { open: true }
}

/** The first day that is not yet complete (or 30 when everything is done). */
export function nextDay(days: DayState[]): number {
  return days.sort((a, b) => a.dayNumber - b.dayNumber).find((d) => !d.completed)?.dayNumber ?? TOTAL_DAYS
}

/** A day counts as complete when every checklist item is ticked and, if it has a quiz, the quiz was passed. */
export function isDayComplete(checklistLength: number, checklistDone: number[], hasQuiz: boolean, quizPassed: boolean): boolean {
  const ticked = new Set(checklistDone.filter((i) => i >= 0 && i < checklistLength))
  return ticked.size === checklistLength && (!hasQuiz || quizPassed)
}

export function weekOf(day: number): number {
  return day <= 7 ? 1 : day <= 14 ? 2 : day <= 21 ? 3 : 4
}

export function weeklyProgress(days: DayState[]): { week: number; done: number; total: number; percent: number }[] {
  return [1, 2, 3, 4].map((week) => {
    const inWeek = days.filter((d) => weekOf(d.dayNumber) === week)
    const done = inWeek.filter((d) => d.completed).length
    return { week, done, total: inWeek.length, percent: inWeek.length ? Math.round((done / inWeek.length) * 100) : 0 }
  })
}
