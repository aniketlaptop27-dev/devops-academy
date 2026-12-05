/** Pure quiz grading. Always runs on the server; answer keys never reach the browser. */

export type QuestionKind = 'MCQ' | 'MULTI_SELECT' | 'TRUE_FALSE' | 'FILL_BLANK' | 'COMMAND' | 'SCENARIO' | 'CONFIG'

export interface GradableQuestion {
  id: string
  type: QuestionKind
  points: number
  acceptedAnswers: string[]
  answers: { id: string; isCorrect: boolean }[]
}

export type Response = string | string[] | undefined

export const TYPED_KINDS: QuestionKind[] = ['FILL_BLANK', 'COMMAND']

/** Normalises typed answers: trims, collapses whitespace, unifies quotes, drops a trailing semicolon. */
export function normalizeAnswer(text: string, kind: QuestionKind): string {
  let t = text.trim().replace(/\s+/g, ' ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/;$/, '').trim()
  if (kind === 'COMMAND') t = t.replace(/^\$\s*/, '').replace(/^sudo /, '')
  else t = t.toLowerCase()
  return t
}

export function isCorrect(q: GradableQuestion, response: Response): boolean {
  if (response === undefined || response === '' || (Array.isArray(response) && !response.length)) return false
  if (TYPED_KINDS.includes(q.type)) {
    if (typeof response !== 'string' || response.length > 500) return false
    const given = normalizeAnswer(response, q.type)
    return q.acceptedAnswers.some((a) => normalizeAnswer(a, q.type) === given)
  }
  const correct = q.answers.filter((a) => a.isCorrect).map((a) => a.id).sort()
  const chosen = (Array.isArray(response) ? response : [response]).filter((id) => q.answers.some((a) => a.id === id))
  const unique = [...new Set(chosen)].sort()
  if (q.type !== 'MULTI_SELECT' && unique.length !== 1) return false
  return unique.length === correct.length && unique.every((id, i) => id === correct[i])
}

export interface GradeResult {
  score: number
  maxScore: number
  percent: number
  passed: boolean
  perQuestion: Record<string, boolean>
}

export function grade(questions: GradableQuestion[], responses: Record<string, Response>, passingScore: number): GradeResult {
  let score = 0
  let maxScore = 0
  const perQuestion: Record<string, boolean> = {}
  for (const q of questions) {
    maxScore += q.points
    const right = isCorrect(q, responses[q.id])
    perQuestion[q.id] = right
    if (right) score += q.points
  }
  const percent = maxScore ? Math.round((score / maxScore) * 100) : 0
  return { score, maxScore, percent, passed: percent >= passingScore, perQuestion }
}

/** Fisher–Yates with an injectable random source (tests pass a seeded one). */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

export function draw<T>(pool: T[], count: number | null | undefined, doShuffle: boolean, random?: () => number): T[] {
  const ordered = doShuffle ? shuffle(pool, random) : pool
  return count ? ordered.slice(0, count) : ordered
}

/** Grace period for network latency when enforcing time limits. */
export const TIME_GRACE_SECONDS = 30

export function isOvertime(startedAt: Date, limitSeconds: number | null, now = new Date()): boolean {
  if (!limitSeconds) return false
  return (now.getTime() - startedAt.getTime()) / 1000 > limitSeconds + TIME_GRACE_SECONDS
}
