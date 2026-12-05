import { seedVideos } from './seed-videos'
import type { PrismaClient, Prisma } from '@/lib/generated/prisma/client'
import type { Content } from '@/lib/content/load'
import type { QuestionFile } from '@/lib/validation/content'

export interface SeedSummary {
  courses: number
  modules: number
  lessons: number
  challengeDays: number
  publishedDays: number
  questions: number
  quizzes: number
  playgroundExercises: number
  labs: number
  projects: number
  interviewQuestions: number
  achievements: number
  videos: number
}

type Tx = Prisma.TransactionClient

/** Answer options for a question file entry (TRUE_FALSE gets True/False automatically). */
function optionsFor(q: QuestionFile): { text: string; isCorrect: boolean }[] {
  if (q.type === 'FILL_BLANK' || q.type === 'COMMAND') return []
  const options = q.options ?? (q.type === 'TRUE_FALSE' ? ['True', 'False'] : [])
  const correct = new Set(Array.isArray(q.correct) ? q.correct : [q.correct ?? -1])
  return options.map((text, i) => ({ text, isCorrect: correct.has(i) }))
}

async function syncQuiz(
  tx: Tx,
  slug: string,
  data: {
    title: string
    description: string
    kind: 'COURSE' | 'CHALLENGE_DAY' | 'WEEKLY_ASSESSMENT' | 'FINAL_EXAM'
    timeLimitSeconds: number | null
    questionsPerAttempt: number
    passingScore?: number
    courseId?: string | null
    challengeDayId?: string | null
  },
  questionIds: string[],
) {
  const quiz = await tx.quiz.upsert({ where: { slug }, create: { slug, ...data }, update: data })
  await tx.quizQuestion.deleteMany({ where: { quizId: quiz.id } })
  if (questionIds.length) {
    await tx.quizQuestion.createMany({ data: questionIds.map((questionId, order) => ({ quizId: quiz.id, questionId, order })) })
  }
  return quiz
}

/**
 * Loads all authored content into the database. Idempotent: re-running updates rows in place
 * (matched by slug / number / stable key) and never duplicates them. Learner data is never touched.
 */
export async function seedContent(prisma: PrismaClient, content: Content): Promise<SeedSummary> {
  await prisma.$transaction(
    async (tx) => {
      // ── Courses
      const courseIds = new Map<string, string>()
      for (const [index, c] of content.courses.entries()) {
        const data = {
          order: index + 1,
          title: c.title,
          summary: c.summary,
          description: c.description,
          difficulty: c.difficulty,
          estimatedHours: c.estimatedHours,
          tools: c.tools,
          prerequisites: c.prerequisites,
          objectives: c.objectives,
          topics: c.topics,
          icon: c.icon ?? null,
        }
        const row = await tx.course.upsert({ where: { slug: c.slug }, create: { slug: c.slug, ...data }, update: data })
        courseIds.set(c.slug, row.id)
      }

      // ── Modules + lessons
      for (const file of content.lessons) {
        const courseId = courseIds.get(file.course)!
        for (const [mi, m] of file.modules.entries()) {
          const mod = await tx.module.upsert({
            where: { courseId_slug: { courseId, slug: m.slug } },
            create: { courseId, slug: m.slug, order: mi + 1, title: m.title, summary: m.summary ?? null },
            update: { order: mi + 1, title: m.title, summary: m.summary ?? null },
          })
          for (const [li, l] of m.lessons.entries()) {
            const data = {
              order: li + 1,
              title: l.title,
              summary: l.summary ?? null,
              content: l.content,
              difficulty: l.difficulty ?? content.courses.find((c) => c.slug === file.course)!.difficulty,
              durationMinutes: l.minutes,
              keyTerms: l.terms,
              resources: l.resources,
            }
            await tx.lesson.upsert({
              where: { moduleId_slug: { moduleId: mod.id, slug: l.slug } },
              create: { moduleId: mod.id, slug: l.slug, ...data },
              update: data,
            })
          }
        }
      }

      // ── Question bank (stable keys: "<course>:<n>")
      const questionIdsByCourse = new Map<string, string[]>()
      for (const file of content.quizzes) {
        const courseId = courseIds.get(file.course)!
        const ids: string[] = []
        for (const [i, q] of file.questions.entries()) {
          const key = `${file.course}:${String(i + 1).padStart(2, '0')}`
          const data = {
            type: q.type,
            prompt: q.prompt,
            codeSnippet: q.code ?? null,
            codeLanguage: q.language ?? null,
            explanation: q.explanation,
            difficulty: q.difficulty,
            topic: q.topic,
            tags: [file.course, q.topic],
            acceptedAnswers: q.accepted ?? [],
            courseId,
          }
          const row = await tx.question.upsert({ where: { key }, create: { key, ...data }, update: data })
          // Recreate options only if they changed (attempts reference option ids).
          const wanted = optionsFor(q)
          const existing = await tx.answer.findMany({ where: { questionId: row.id }, orderBy: { order: 'asc' } })
          const same = existing.length === wanted.length && existing.every((a, j) => a.text === wanted[j]!.text)
          if (same) {
            for (const [j, a] of existing.entries()) {
              if (a.isCorrect !== wanted[j]!.isCorrect) await tx.answer.update({ where: { id: a.id }, data: { isCorrect: wanted[j]!.isCorrect } })
            }
          } else {
            await tx.answer.deleteMany({ where: { questionId: row.id } })
            if (wanted.length) await tx.answer.createMany({ data: wanted.map((w, order) => ({ ...w, order, questionId: row.id })) })
          }
          ids.push(row.id)
        }
        questionIdsByCourse.set(file.course, ids)
      }
      for (const file of content.quizzes) {
        const course = content.courses.find((c) => c.slug === file.course)!
        await syncQuiz(
          tx,
          `course-${file.course}`,
          {
            title: `${course.title} quiz`,
            description: `Ten questions drawn at random from the ${course.title} question bank. Different questions each attempt.`,
            kind: 'COURSE',
            timeLimitSeconds: 15 * 60,
            questionsPerAttempt: 10,
            courseId: courseIds.get(file.course)!,
          },
          questionIdsByCourse.get(file.course) ?? [],
        )
      }

      // ── 30-day challenge (schedule + daily content)
      const dayIds = new Map<number, string>()
      for (const d of content.days) {
        const c = content.dayContent.find((x) => x.day === d.dayNumber)
        const data = {
          week: d.week,
          title: d.title,
          summary: d.summary,
          topics: d.topics,
          isAssessment: d.isAssessment,
          projectMilestone: d.projectMilestone,
          estimatedMinutes: c?.minutes ?? (d.isAssessment ? 120 : 90),
          objectives: c?.objectives ?? [],
          notes: c?.notes ?? '',
          keyTerms: c?.terms ?? [],
          demonstration: c?.demonstration ?? null,
          commands: c?.commands ?? [],
          assignment: c?.assignment ?? null,
          checklist: c?.checklist ?? [],
          dailySummary: c?.summary ?? null,
          resources: c?.resources ?? [],
          nextPreview: null as string | null,
          published: Boolean(c),
        }
        const next = content.days.find((x) => x.dayNumber === d.dayNumber + 1)
        data.nextPreview = next ? `Day ${next.dayNumber}: ${next.title} (${next.topics.join(', ')})` : 'You have reached the end of the challenge. Congratulations!'
        const row = await tx.challengeDay.upsert({ where: { dayNumber: d.dayNumber }, create: { dayNumber: d.dayNumber, ...data }, update: data })
        dayIds.set(d.dayNumber, row.id)
      }
      const allQuestionIds = [...questionIdsByCourse.values()].flat()
      for (const c of content.dayContent) {
        const schedule = content.days.find((d) => d.dayNumber === c.day)!
        if (schedule.isAssessment) {
          // Assessment days use the weekly assessment / final exam instead of a daily check.
          await tx.quiz.updateMany({ where: { slug: `day-${c.day}` }, data: { challengeDayId: null, published: false } })
          continue
        }
        const pool = c.quizCourses.flatMap((slug) => questionIdsByCourse.get(slug) ?? [])
        await syncQuiz(
          tx,
          `day-${c.day}`,
          {
            title: `Day ${c.day} knowledge check`,
            description: `Five quick questions on ${schedule.topics.join(', ')}.`,
            kind: 'CHALLENGE_DAY',
            timeLimitSeconds: null,
            questionsPerAttempt: 5,
            challengeDayId: dayIds.get(c.day)!,
          },
          pool,
        )
      }
      for (const week of [1, 2, 3]) {
        const weekDays = content.dayContent.filter((d) => content.days.find((s) => s.dayNumber === d.day)?.week === week)
        const pool = [...new Set(weekDays.flatMap((d) => d.quizCourses).flatMap((slug) => questionIdsByCourse.get(slug) ?? []))]
        if (!pool.length) continue
        await syncQuiz(
          tx,
          `week-${week}-assessment`,
          {
            title: `Week ${week} assessment`,
            description: `Fifteen questions covering everything from week ${week}. Pass mark 70%.`,
            kind: 'WEEKLY_ASSESSMENT',
            timeLimitSeconds: 25 * 60,
            questionsPerAttempt: 15,
            challengeDayId: dayIds.get(week * 7)!,
          },
          pool,
        )
      }
      if (allQuestionIds.length) {
        await syncQuiz(
          tx,
          'final-exam',
          {
            title: '30 Days to DevOps: final exam',
            description: 'Thirty questions from across the whole programme. Pass mark 70%.',
            kind: 'FINAL_EXAM',
            timeLimitSeconds: 45 * 60,
            questionsPerAttempt: 30,
            challengeDayId: dayIds.get(30)!,
          },
          allQuestionIds,
        )
      }

      // ── Playground
      for (const file of content.playground) {
        for (const [i, e] of file.exercises.entries()) {
          const data = {
            category: file.category,
            kind: e.kind,
            order: i + 1,
            title: e.title,
            description: e.description,
            objective: e.objective,
            difficulty: e.difficulty,
            hint: e.hint,
            expectedCommand: e.expectedCommand ?? null,
            expectedOutput: e.expectedOutput ?? null,
            starterCode: e.starterCode ?? null,
            validation: e.validation,
            initialState: (e.initialState ?? null) as Prisma.InputJsonValue | null,
            explanation: e.explanation,
          }
          // Free the (category, order) slot if another exercise currently holds it.
          await tx.playgroundExercise.updateMany({
            where: { category: file.category, order: i + 1, NOT: { slug: e.slug } },
            data: { order: 1000 + i },
          })
          await tx.playgroundExercise.upsert({
            where: { slug: e.slug },
            create: { slug: e.slug, ...data, initialState: data.initialState ?? undefined },
            update: { ...data, initialState: data.initialState ?? undefined },
          })
        }
      }

      // ── Labs
      for (const lab of content.labs) {
        const data = {
          slug: lab.slug,
          title: lab.title,
          difficulty: lab.difficulty,
          tools: lab.tools,
          objective: lab.objective,
          theory: lab.theory,
          prerequisites: lab.prerequisites,
          expectedOutput: lab.expectedOutput ?? null,
          commonErrors: lab.commonErrors,
          troubleshooting: lab.troubleshooting ?? null,
          submission: lab.submission,
          checklist: lab.checklist,
          courseId: courseIds.get(lab.course) ?? null,
        }
        const row = await tx.lab.upsert({ where: { number: lab.number }, create: { number: lab.number, ...data }, update: data })
        await tx.labExercise.deleteMany({ where: { labId: row.id } })
        await tx.labExercise.createMany({
          data: lab.steps.map((s, i) => ({
            labId: row.id,
            order: i + 1,
            title: s.title,
            instruction: s.instruction,
            commands: s.commands,
            expectedOutput: s.expectedOutput ?? null,
            hint: s.hint ?? null,
          })),
        })
      }

      // ── Projects
      for (const p of content.projects) {
        const data = {
          slug: p.slug,
          title: p.title,
          overview: p.overview,
          useCase: p.useCase,
          difficulty: p.difficulty,
          estimatedHours: p.estimatedHours,
          architectureMermaid: p.architecture,
          techStack: p.techStack,
          prerequisites: p.prerequisites,
          folderStructure: p.folderStructure,
          files: p.files,
          steps: p.steps,
          testing: p.testing,
          troubleshooting: p.troubleshooting,
          readmeTemplate: p.readme,
          interviewQuestions: p.interviewQuestions,
        }
        await tx.project.upsert({ where: { number: p.number }, create: { number: p.number, ...data }, update: data })
      }

      // ── Interview questions
      for (const file of content.interview) {
        for (const [i, q] of file.questions.entries()) {
          const key = `${file.category}:${String(i + 1).padStart(2, '0')}`
          const data = {
            category: file.category,
            level: q.level,
            isScenario: q.scenario,
            question: q.question,
            answer: q.answer,
            followUps: q.followUps,
            order: i + 1,
          }
          await tx.interviewQuestion.upsert({ where: { key }, create: { key, ...data }, update: data })
        }
      }

      // ── Achievements
      for (const a of content.achievements) {
        const data = { title: a.title, description: a.description, category: a.category, icon: a.icon ?? null, criteria: a.criteria as Prisma.InputJsonValue }
        await tx.achievement.upsert({ where: { slug: a.slug }, create: { slug: a.slug, ...data }, update: data })
      }
    },
    { timeout: 120_000, maxWait: 30_000 },
  )

  const [courses, modules, lessons, challengeDays, publishedDays, questions, quizzes, playgroundExercises, labs, projects, interviewQuestions, achievements] =
    await Promise.all([
      prisma.course.count(),
      prisma.module.count(),
      prisma.lesson.count(),
      prisma.challengeDay.count(),
      prisma.challengeDay.count({ where: { published: true } }),
      prisma.question.count(),
      prisma.quiz.count(),
      prisma.playgroundExercise.count(),
      prisma.lab.count(),
      prisma.project.count(),
      prisma.interviewQuestion.count(),
      prisma.achievement.count(),
    ])
  const videos = await seedVideos(prisma)
  return { courses, modules, lessons, challengeDays, publishedDays, questions, quizzes, playgroundExercises, labs, projects, interviewQuestions, achievements, videos }
}
