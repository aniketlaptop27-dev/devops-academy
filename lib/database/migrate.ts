import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createClient, type Client } from '@libsql/client'

/**
 * Applies the SQL migrations in prisma/migrations using libSQL directly.
 * It records them in Prisma's own `_prisma_migrations` table (same columns and checksums),
 * so `prisma migrate dev/deploy` keeps working later. Doing it here means `npm run setup`
 * never needs Prisma's native engine download — handy behind proxies or offline.
 */
export async function applyMigrations(client: Client, migrationsDir = path.join(process.cwd(), 'prisma', 'migrations')) {
  await client.execute(`CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
    "id" TEXT PRIMARY KEY NOT NULL,
    "checksum" TEXT NOT NULL,
    "finished_at" DATETIME,
    "migration_name" TEXT NOT NULL,
    "logs" TEXT,
    "rolled_back_at" DATETIME,
    "started_at" DATETIME NOT NULL DEFAULT current_timestamp,
    "applied_steps_count" INTEGER UNSIGNED NOT NULL DEFAULT 0
  )`)
  const done = new Set(
    (await client.execute(`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`)).rows.map(
      (r) => String(r.migration_name),
    ),
  )
  const names = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
  const applied: string[] = []
  for (const name of names) {
    if (done.has(name)) continue
    const sql = fs.readFileSync(path.join(migrationsDir, name, 'migration.sql'), 'utf8')
    const checksum = crypto.createHash('sha256').update(sql).digest('hex')
    await client.executeMultiple(`BEGIN;\n${sql}\nCOMMIT;`)
    await client.execute({
      sql: `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) VALUES (?, ?, current_timestamp, ?, 1)`,
      args: [crypto.randomUUID(), checksum, name],
    })
    applied.push(name)
  }
  return { applied, total: names.length }
}

export function openLibsql(url: string, authToken?: string): Client {
  if (url.startsWith('file:')) {
    const file = url.slice('file:'.length)
    if (file && file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true })
  }
  return createClient({ url, ...(authToken ? { authToken } : {}) })
}
