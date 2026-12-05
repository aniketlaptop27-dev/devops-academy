import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { applyMigrations, openLibsql } from '@/lib/database/migrate'
import { createPrismaClient } from '@/lib/database/client'
import type { PrismaClient } from '@/lib/generated/prisma/client'

/**
 * Creates a throwaway SQLite database file, applies every migration (with the same runner
 * `npm run setup` uses) and returns a Prisma client for it.
 */
export async function createTestDatabase(): Promise<{ prisma: PrismaClient; url: string; close: () => Promise<void> }> {
  const file = path.join(os.tmpdir(), `devops-academy-test-${crypto.randomUUID()}.db`)
  const url = `file:${file}`
  const client = openLibsql(url)
  await applyMigrations(client)
  client.close()
  const prisma = createPrismaClient(url)
  return {
    prisma,
    url,
    close: async () => {
      await prisma.$disconnect()
      for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true })
    },
  }
}

export async function expectRejected(operation: Promise<unknown>): Promise<void> {
  let failed = false
  try {
    await operation
  } catch {
    failed = true
  }
  if (!failed) throw new Error('Expected the database operation to be rejected, but it succeeded')
}
