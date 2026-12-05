/** Study streaks, computed in UTC calendar days from activity timestamps. */

const dayKey = (d: Date) => d.toISOString().slice(0, 10)

export function streaks(activityDates: Date[], now = new Date()): { current: number; longest: number; activeDays: number } {
  const days = [...new Set(activityDates.map(dayKey))].sort()
  if (!days.length) return { current: 0, longest: 0, activeDays: 0 }
  let longest = 1
  let run = 1
  for (let i = 1; i < days.length; i++) {
    const gap = (Date.parse(days[i]!) - Date.parse(days[i - 1]!)) / 86_400_000
    run = gap === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  // Current streak counts back from today, or from yesterday if nothing has been done yet today.
  const set = new Set(days)
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  if (!set.has(dayKey(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1)
  let current = 0
  while (set.has(dayKey(cursor))) {
    current++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return { current, longest, activeDays: days.length }
}

/** Minutes of study per day for the last `n` days (oldest first), for charts. */
export function dailyMinutes(activities: { createdAt: Date; minutes: number }[], n = 14, now = new Date()): { date: string; minutes: number }[] {
  const out: { date: string; minutes: number }[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i))
    out.push({ date: dayKey(d), minutes: 0 })
  }
  const index = new Map(out.map((o, i) => [o.date, i]))
  for (const a of activities) {
    const i = index.get(dayKey(a.createdAt))
    if (i !== undefined) out[i]!.minutes += a.minutes
  }
  return out
}
