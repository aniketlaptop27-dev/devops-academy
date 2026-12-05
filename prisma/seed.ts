import 'dotenv/config'
import { createPrismaClient } from '../lib/database/client'
import { loadContent } from '../lib/content/load'
import { seedContent } from '../lib/database/seed-content'

/** `npm run db:seed` — (re)load /content into the database. Safe to run any time. */
async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set. Run `npm run setup` first.')
  const prisma = createPrismaClient(url, process.env.DATABASE_AUTH_TOKEN)
  try {
    const s = await seedContent(prisma, loadContent())
    console.log(
      `Seeded ${s.courses} courses · ${s.lessons} lessons · ${s.publishedDays}/${s.challengeDays} challenge days · ` +
        `${s.questions} questions · ${s.quizzes} quizzes · ${s.playgroundExercises} playground exercises · ` +
        `${s.labs} labs · ${s.projects} projects · ${s.interviewQuestions} interview questions · ${s.achievements} achievements · ${s.videos} videos`,
    )
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
