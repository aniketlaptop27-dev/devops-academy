import fs from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'
import { z } from 'zod'
import {
  achievementFileSchema,
  challengeDayFileSchema,
  challengeWeekFileSchema,
  courseFileSchema,
  interviewFileSchema,
  labFileSchema,
  lessonFileSchema,
  playgroundFileSchema,
  projectFileSchema,
  quizFileSchema,
} from '@/lib/validation/content'

const CONTENT_DIR = path.join(process.cwd(), 'content')

function parseFile<T extends z.ZodType>(relative: string, schema: T): z.infer<T> {
  const file = path.join(CONTENT_DIR, relative)
  const raw = fs.readFileSync(file, 'utf8')
  let data: unknown
  try {
    data = relative.endsWith('.json') ? JSON.parse(raw) : YAML.parse(raw)
  } catch (e) {
    throw new Error(`content/${relative} could not be parsed → ${(e as Error).message.split('\n')[0]}`)
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) {
    const where = parsed.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ')
    throw new Error(`content/${relative} is invalid → ${where}`)
  }
  return parsed.data
}

function filesIn(dir: string, ext = '.yaml'): string[] {
  const full = path.join(CONTENT_DIR, dir)
  if (!fs.existsSync(full)) return []
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith(ext))
    .sort()
    .map((f) => `${dir}/${f}`)
}

/** Reads and validates every authored content file, and checks cross-references between them. */
export function loadContent() {
  const courses = parseFile('courses/courses.json', z.array(courseFileSchema))
  const days = parseFile('challenge/days.json', z.array(challengeDayFileSchema).length(30))
  const dayContent = filesIn('challenge').flatMap((f) => parseFile(f, challengeWeekFileSchema).days)
  const lessons = filesIn('lessons').map((f) => parseFile(f, lessonFileSchema))
  const quizzes = filesIn('quizzes').map((f) => parseFile(f, quizFileSchema))
  const playground = filesIn('playground').map((f) => parseFile(f, playgroundFileSchema))
  const labs = filesIn('labs').flatMap((f) => parseFile(f, labFileSchema).labs)
  const projects = filesIn('projects').flatMap((f) => parseFile(f, projectFileSchema).projects)
  const interview = filesIn('interview').map((f) => parseFile(f, interviewFileSchema))
  const achievements = parseFile('achievements/achievements.json', z.array(achievementFileSchema))

  // Cross-checks: everything must point at things that exist.
  const courseSlugs = new Set(courses.map((c) => c.slug))
  const problems: string[] = []
  if (courseSlugs.size !== courses.length) problems.push('duplicate course slugs')
  if (new Set(days.map((d) => d.dayNumber)).size !== 30) problems.push('days.json must contain days 1–30 once')
  for (const l of lessons) if (!courseSlugs.has(l.course)) problems.push(`lessons for unknown course "${l.course}"`)
  for (const q of quizzes) if (!courseSlugs.has(q.course)) problems.push(`quiz for unknown course "${q.course}"`)
  for (const lab of labs) if (!courseSlugs.has(lab.course)) problems.push(`lab ${lab.number} references unknown course "${lab.course}"`)
  for (const d of dayContent)
    for (const c of d.quizCourses) if (!courseSlugs.has(c)) problems.push(`day ${d.day} quizCourses has unknown course "${c}"`)
  if (new Set(dayContent.map((d) => d.day)).size !== dayContent.length) problems.push('a challenge day is defined twice')
  const uniq = (xs: (string | number)[], what: string) => {
    if (new Set(xs).size !== xs.length) problems.push(`duplicate ${what}`)
  }
  uniq(labs.map((l) => l.number), 'lab numbers')
  uniq(labs.map((l) => l.slug), 'lab slugs')
  uniq(projects.map((p) => p.number), 'project numbers')
  uniq(projects.map((p) => p.slug), 'project slugs')
  uniq(playground.flatMap((p) => p.exercises.map((e) => e.slug)), 'playground exercise slugs')
  if (problems.length) throw new Error(`Content problems:\n  • ${problems.join('\n  • ')}`)

  return { courses, days, dayContent, lessons, quizzes, playground, labs, projects, interview, achievements }
}

export type Content = ReturnType<typeof loadContent>
