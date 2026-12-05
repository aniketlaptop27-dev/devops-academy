import 'server-only'
import { createPrismaClient } from './client'
import { serverEnv } from '@/lib/env/server'
import type { PrismaClient } from '@/lib/generated/prisma/client'

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createPrismaClient(serverEnv().DATABASE_URL, serverEnv().DATABASE_AUTH_TOKEN)

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
