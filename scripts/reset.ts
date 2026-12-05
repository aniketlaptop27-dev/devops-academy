/** `npm run db:reset` — deletes the LOCAL SQLite database file and runs setup again. All local accounts and progress are lost. */
import fs from 'node:fs'
import path from 'node:path'
import 'dotenv/config'

const url = process.env.DATABASE_URL ?? 'file:./data/devops-academy.db'
if (!url.startsWith('file:')) {
  console.error('db:reset only works on a local SQLite file. Refusing to touch a remote database.')
  process.exit(1)
}
const file = path.resolve(url.slice('file:'.length))
for (const f of [file, `${file}-wal`, `${file}-shm`, `${file}-journal`]) fs.rmSync(f, { force: true })
console.log(`Deleted ${path.relative(process.cwd(), file)}. Re-running setup…`)
await import('./setup')
