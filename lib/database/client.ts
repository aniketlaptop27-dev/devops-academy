import { PrismaLibSql } from '@prisma/adapter-libsql'
import { PrismaClient } from '@/lib/generated/prisma/client'

/**
 * Creates a Prisma client backed by libSQL/SQLite.
 * `url` is a local file ("file:./data/devops-academy.db") or a remote libSQL/Turso URL ("libsql://…").
 */
export function createPrismaClient(url: string, authToken?: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaLibSql({ url, ...(authToken ? { authToken } : {}) }) })
}
