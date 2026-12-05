/**
 * Builds a ready-to-use SQLite database (migrations + all content + videos) at the given path.
 * Used by the portable Windows package so the app needs no setup step on first launch.
 *   npx tsx scripts/build-seed-db.ts dist/DevOps-Academy/app/seed.db
 */
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { applyMigrations, openLibsql } from '../lib/database/migrate'
import { createPrismaClient } from '../lib/database/client'
import { loadContent } from '../lib/content/load'
import { seedContent } from '../lib/database/seed-content'

const target = resolve(process.argv[2] ?? 'seed.db')
rmSync(target, { force: true })
const url = `file:${target}`
const client = await openLibsql(url)
await applyMigrations(client, resolve('prisma/migrations'))
client.close()
const prisma = createPrismaClient(url)
const s = await seedContent(prisma, loadContent())
await prisma.$disconnect()
console.log(`Seed database written to ${target}:`, JSON.stringify(s))
