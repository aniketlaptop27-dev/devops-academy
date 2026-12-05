/**
 * `npm run setup` — one command to get a working local install:
 *   1. creates .env from .env.example (with a fresh random auth secret) if it doesn't exist
 *   2. creates the SQLite database and applies all migrations
 *   3. loads all learning content
 * Safe to run again at any time (it only adds what's missing and refreshes content).
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const envPath = path.join(root, '.env')
const examplePath = path.join(root, '.env.example')

function step(msg: string) {
  console.log(`\n▸ ${msg}`)
}

async function main() {
  step('Environment')
  if (!fs.existsSync(envPath)) {
    const secret = crypto.randomBytes(48).toString('base64')
    const text = fs.readFileSync(examplePath, 'utf8').replace(/^BETTER_AUTH_SECRET=""$/m, `BETTER_AUTH_SECRET="${secret}"`)
    fs.writeFileSync(envPath, text)
    console.log('  Created .env with a new random BETTER_AUTH_SECRET.')
  } else {
    const text = fs.readFileSync(envPath, 'utf8')
    if (/^BETTER_AUTH_SECRET=""$/m.test(text)) {
      fs.writeFileSync(envPath, text.replace(/^BETTER_AUTH_SECRET=""$/m, `BETTER_AUTH_SECRET="${crypto.randomBytes(48).toString('base64')}"`))
      console.log('  Filled in the empty BETTER_AUTH_SECRET in .env.')
    } else {
      console.log('  .env already exists, keeping it.')
    }
  }
  const { config } = await import('dotenv')
  config({ path: envPath, override: true, quiet: true })
  const url = process.env.DATABASE_URL ?? 'file:./data/devops-academy.db'

  step('Database')
  const { applyMigrations, openLibsql } = await import('../lib/database/migrate')
  const client = openLibsql(url, process.env.DATABASE_AUTH_TOKEN)
  const { applied, total } = await applyMigrations(client)
  client.close()
  console.log(applied.length ? `  Applied ${applied.length} migration(s): ${applied.join(', ')}` : `  Up to date (${total} migration(s)).`)

  step('Learning content')
  const { createPrismaClient } = await import('../lib/database/client')
  const { loadContent } = await import('../lib/content/load')
  const { seedContent } = await import('../lib/database/seed-content')
  const prisma = createPrismaClient(url, process.env.DATABASE_AUTH_TOKEN)
  try {
    const s = await seedContent(prisma, loadContent())
    console.log(`  ${s.courses} courses, ${s.lessons} lessons, ${s.publishedDays}/${s.challengeDays} challenge days, ${s.questions} quiz questions,`)
    console.log(`  ${s.playgroundExercises} playground exercises, ${s.labs} labs, ${s.projects} projects, ${s.interviewQuestions} interview questions, ${s.videos} lesson videos.`)
  } finally {
    await prisma.$disconnect()
  }

  const hasGemini = Boolean(process.env.GEMINI_API_KEY)
  console.log(`
✔ Setup complete.

  Start the app:   npm run dev
  Then open:       http://localhost:3000
  The first account you create becomes the admin.
${hasGemini ? '' : '\n  Optional: add GEMINI_API_KEY to .env to switch on the AI mentor (https://aistudio.google.com/apikey).\n'}`)
}

main().catch((err) => {
  console.error(`\n✖ Setup failed: ${err instanceof Error ? err.message : err}`)
  process.exit(1)
})
