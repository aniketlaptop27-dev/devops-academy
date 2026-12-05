/** Date helpers for server components (kept out of render bodies so they stay pure). */
export function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 86_400_000)
}
