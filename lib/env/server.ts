import 'server-only'
import { z } from 'zod'

/**
 * Server-side environment, validated once at startup.
 * Secrets (API keys, auth secret) are only ever read here — never import this file from client components.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required. Run `npm run setup` (it creates .env for you).')
    .refine((v) => /^(file:|libsql:\/\/|https:\/\/)/.test(v), 'DATABASE_URL must be a SQLite file ("file:./data/devops-academy.db") or a libSQL URL'),
  DATABASE_AUTH_TOKEN: z.string().optional(),
  APP_URL: z.string().url().default('http://localhost:3000'),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters. Run `npm run setup`.').optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
})

export type ServerEnv = z.infer<typeof schema>

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = schema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  • ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment configuration:\n${problems}`)
  }
  return result.data
}

let cached: ServerEnv | undefined
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env)
  return cached
}
