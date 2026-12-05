import 'server-only'
import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from './auth'

export type Role = 'student' | 'instructor' | 'admin'
export interface SessionUser {
  id: string
  name: string
  email: string
  image?: string | null
  role: Role
}

/** Current user or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return null
  const u = session.user as typeof session.user & { role?: string }
  const role: Role = u.role === 'admin' || u.role === 'instructor' ? u.role : 'student'
  return { id: u.id, name: u.name, email: u.email, image: u.image, role }
})

/** Use in pages and server actions that need a signed-in user. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in')
  return user
}

/** Use in admin pages and admin server actions. Checked on the server — never trust the client. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/dashboard')
  return user
}
