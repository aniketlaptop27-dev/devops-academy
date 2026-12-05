import 'server-only'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { nextCookies } from 'better-auth/next-js'
import { prisma } from '@/lib/database/prisma'
import { serverEnv } from '@/lib/env/server'

const env = serverEnv()
const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
    : undefined

/**
 * Better Auth: email + password (scrypt-hashed), optional Google sign-in, HttpOnly cookie sessions.
 * The first account ever created becomes an admin, so a fresh local install can open /admin.
 */
export const auth = betterAuth({
  appName: 'DevOps Academy',
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL ?? env.APP_URL,
  trustedOrigins: [...new Set([env.APP_URL, 'http://localhost:3000', 'http://127.0.0.1:3000'])],
  database: prismaAdapter(prisma, { provider: 'sqlite' }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  socialProviders: google,
  session: {
    expiresIn: 60 * 60 * 24 * 14, // 14 days
    updateAge: 60 * 60 * 24, // refresh daily while active
  },
  user: {
    additionalFields: {
      role: { type: 'string', input: false, defaultValue: 'student' },
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 3 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const count = await prisma.user.count()
          return { data: { ...user, role: count === 0 ? 'admin' : 'student' } }
        },
      },
    },
  },
  plugins: [nextCookies()],
})

export const googleEnabled = Boolean(google)

export type AuthSession = typeof auth.$Infer.Session
