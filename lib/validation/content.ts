import { z } from 'zod'

/**
 * Schemas for the authored content files in /content.
 * `npm run setup` / `npm run db:seed` refuse to load a file that doesn't match.
 */

export const difficulty = z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'])
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case')
const term = z.object({ term: z.string(), definition: z.string() })
const resource = z.object({ title: z.string(), url: z.string().url() })

// ── Courses ────────────────────────────────────────────────
export const courseFileSchema = z.object({
  slug,
  title: z.string().min(3),
  icon: z.string().optional(),
  difficulty,
  estimatedHours: z.number().int().positive(),
  summary: z.string().min(10),
  description: z.string().min(20),
  tools: z.array(z.string()),
  prerequisites: z.array(z.string()),
  objectives: z.array(z.string()).min(1),
  topics: z.array(z.string()).min(1),
})

// ── Lessons (content/lessons/<course-slug>.yaml) ───────────
export const lessonSchema = z.object({
  slug,
  title: z.string().min(3),
  minutes: z.number().int().positive().default(15),
  difficulty: difficulty.optional(),
  summary: z.string().optional(),
  terms: z.array(term).default([]),
  resources: z.array(resource).default([]),
  content: z.string().min(50),
})
export const lessonFileSchema = z.object({
  course: slug,
  modules: z
    .array(
      z.object({
        slug,
        title: z.string(),
        summary: z.string().optional(),
        lessons: z.array(lessonSchema).min(1),
      }),
    )
    .min(1),
})

// ── 30-day challenge ───────────────────────────────────────
export const challengeDayFileSchema = z.object({
  dayNumber: z.number().int().min(1).max(30),
  week: z.number().int().min(1).max(4),
  weekTitle: z.string(),
  title: z.string().min(3),
  summary: z.string(),
  topics: z.array(z.string()).min(1),
  isAssessment: z.boolean(),
  projectMilestone: z.string().nullable(),
})
export const challengeDayContentSchema = z.object({
  day: z.number().int().min(1).max(30),
  minutes: z.number().int().positive(),
  quizCourses: z.array(slug).min(1),
  objectives: z.array(z.string()).min(2),
  terms: z.array(term).min(1),
  notes: z.string().min(100),
  demonstration: z.string().min(20),
  commands: z.array(z.object({ command: z.string(), explanation: z.string() })).default([]),
  assignment: z.string().min(20),
  checklist: z.array(z.string()).min(2),
  summary: z.string(),
  resources: z.array(resource).default([]),
})
export const challengeWeekFileSchema = z.object({ days: z.array(challengeDayContentSchema).min(1) })

// ── Quizzes (content/quizzes/<course-slug>.yaml) ───────────
export const questionSchema = z
  .object({
    type: z.enum(['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'FILL_BLANK', 'COMMAND', 'SCENARIO', 'CONFIG']),
    topic: z.string(),
    difficulty: difficulty.default('BEGINNER'),
    prompt: z.string().min(5),
    code: z.string().optional(),
    language: z.string().optional(),
    options: z.array(z.string()).optional(),
    correct: z.union([z.number().int(), z.array(z.number().int())]).optional(),
    accepted: z.array(z.string()).optional(),
    explanation: z.string().min(5),
  })
  .superRefine((q, ctx) => {
    const choice = ['MCQ', 'MULTI_SELECT', 'TRUE_FALSE', 'SCENARIO', 'CONFIG'].includes(q.type) && q.options
    if (q.type === 'TRUE_FALSE' && q.options === undefined && typeof q.correct !== 'number') {
      ctx.addIssue({ code: 'custom', message: 'TRUE_FALSE needs correct: 0 (true) or 1 (false)' })
    }
    if (choice) {
      const idx = Array.isArray(q.correct) ? q.correct : [q.correct]
      if (idx.some((i) => i === undefined || i < 0 || i >= (q.options?.length ?? 0))) {
        ctx.addIssue({ code: 'custom', message: 'correct must index into options' })
      }
    }
    if ((q.type === 'FILL_BLANK' || q.type === 'COMMAND') && !q.accepted?.length) {
      ctx.addIssue({ code: 'custom', message: `${q.type} needs accepted answers` })
    }
    if (!['FILL_BLANK', 'COMMAND', 'TRUE_FALSE'].includes(q.type) && !q.options?.length) {
      ctx.addIssue({ code: 'custom', message: `${q.type} needs options` })
    }
  })
export const quizFileSchema = z.object({ course: slug, questions: z.array(questionSchema).min(15) })

// ── Playground (content/playground/<category>.yaml) ────────
const optPath = z.string().optional()
export const validationRuleSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('dirExists'), path: z.string() }),
  z.object({ type: z.literal('fileExists'), path: z.string() }),
  z.object({ type: z.literal('pathMissing'), path: z.string() }),
  z.object({ type: z.literal('fileContains'), path: z.string(), text: z.string() }),
  z.object({ type: z.literal('cwdIs'), path: z.string() }),
  z.object({ type: z.literal('commandUsed'), pattern: z.string(), label: z.string().optional() }),
  z.object({ type: z.literal('outputContains'), text: z.string() }),
  z.object({ type: z.literal('gitInitialized'), path: optPath }),
  z.object({ type: z.literal('gitCommitCount'), min: z.number().int(), path: optPath }),
  z.object({ type: z.literal('gitBranchExists'), branch: z.string(), path: optPath }),
  z.object({ type: z.literal('gitCurrentBranch'), branch: z.string(), path: optPath }),
  z.object({ type: z.literal('gitClean'), path: optPath }),
  z.object({ type: z.literal('dockerImageExists'), image: z.string() }),
  z.object({ type: z.literal('dockerContainerRunning'), name: z.string().optional(), image: z.string().optional() }),
  z.object({ type: z.literal('dockerContainerMissing'), name: z.string() }),
  z.object({ type: z.literal('yamlValid'), path: optPath }),
  z.object({ type: z.literal('yamlPathEquals'), path: z.string(), value: z.union([z.string(), z.number(), z.boolean()]), file: optPath }),
  z.object({ type: z.literal('yamlPathExists'), path: z.string(), file: optPath }),
  z.object({ type: z.literal('textMatches'), pattern: z.string(), flags: z.string().optional(), label: z.string().optional() }),
])
export const initialStateSchema = z.object({
  files: z.record(z.string(), z.string()).optional(),
  dirs: z.array(z.string()).optional(),
  cwd: z.string().optional(),
  images: z.array(z.string()).optional(),
  gitInit: z.array(z.string()).optional(),
})
export type InitialState = z.infer<typeof initialStateSchema>
export const playgroundExerciseSchema = z.object({
  slug,
  title: z.string(),
  kind: z.enum(['terminal', 'editor']).default('terminal'),
  difficulty: difficulty.default('BEGINNER'),
  objective: z.string(),
  description: z.string(),
  hint: z.string(),
  expectedCommand: z.string().optional(),
  expectedOutput: z.string().optional(),
  starterCode: z.string().optional(),
  initialState: initialStateSchema.optional(),
  validation: z.array(validationRuleSchema).min(1),
  explanation: z.string(),
})
export const playgroundFileSchema = z.object({
  category: z.enum(['LINUX', 'GIT', 'DOCKER', 'NETWORKING', 'BASH', 'YAML', 'GITHUB_ACTIONS', 'TERRAFORM', 'ANSIBLE', 'KUBERNETES']),
  exercises: z.array(playgroundExerciseSchema).min(3),
})

// ── Labs ───────────────────────────────────────────────────
export const labSchema = z.object({
  number: z.number().int().positive(),
  slug,
  course: slug,
  title: z.string(),
  difficulty,
  tools: z.array(z.string()),
  objective: z.string(),
  theory: z.string(),
  prerequisites: z.array(z.string()),
  steps: z
    .array(
      z.object({
        title: z.string(),
        instruction: z.string(),
        commands: z.array(z.string()).default([]),
        expectedOutput: z.string().optional(),
        hint: z.string().optional(),
      }),
    )
    .min(2),
  expectedOutput: z.string().optional(),
  commonErrors: z.array(z.object({ error: z.string(), cause: z.string(), fix: z.string() })).default([]),
  troubleshooting: z.string().optional(),
  submission: z.string(),
  checklist: z.array(z.string()).min(2),
})
export const labFileSchema = z.object({ labs: z.array(labSchema).min(1) })

// ── Projects ───────────────────────────────────────────────
export const projectSchema = z.object({
  number: z.number().int().positive(),
  slug,
  title: z.string(),
  difficulty,
  estimatedHours: z.number().int().positive(),
  overview: z.string(),
  useCase: z.string(),
  architecture: z.string(), // mermaid
  techStack: z.array(z.string()),
  prerequisites: z.array(z.string()),
  folderStructure: z.string(),
  files: z.array(z.object({ path: z.string(), language: z.string(), content: z.string() })).min(1),
  steps: z.string(),
  testing: z.string(),
  troubleshooting: z.string(),
  readme: z.string(),
  interviewQuestions: z.array(z.object({ question: z.string(), answer: z.string() })).min(2),
})
export const projectFileSchema = z.object({ projects: z.array(projectSchema).min(1) })

// ── Interview preparation ──────────────────────────────────
export const interviewFileSchema = z.object({
  category: z.string(),
  label: z.string(),
  questions: z
    .array(
      z.object({
        level: difficulty,
        scenario: z.boolean().default(false),
        question: z.string(),
        answer: z.string(),
        followUps: z.array(z.string()).default([]),
      }),
    )
    .min(4),
})

// ── Achievements ───────────────────────────────────────────
export const achievementFileSchema = z.object({
  slug,
  title: z.string(),
  description: z.string(),
  category: z.string(),
  icon: z.string().optional(),
  criteria: z.record(z.string(), z.unknown()),
})

export type CourseFile = z.infer<typeof courseFileSchema>
export type LessonFile = z.infer<typeof lessonFileSchema>
export type ChallengeDayFile = z.infer<typeof challengeDayFileSchema>
export type ChallengeDayContent = z.infer<typeof challengeDayContentSchema>
export type QuestionFile = z.infer<typeof questionSchema>
export type QuizFile = z.infer<typeof quizFileSchema>
export type ValidationRule = z.infer<typeof validationRuleSchema>
export type PlaygroundFile = z.infer<typeof playgroundFileSchema>
export type PlaygroundExerciseFile = z.infer<typeof playgroundExerciseSchema>
export type LabFile = z.infer<typeof labSchema>
export type ProjectFile = z.infer<typeof projectSchema>
export type InterviewFile = z.infer<typeof interviewFileSchema>
export type AchievementFile = z.infer<typeof achievementFileSchema>
