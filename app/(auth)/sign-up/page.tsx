import type { Metadata } from 'next'
import { AuthForm } from '@/components/auth/auth-form'
import { googleEnabled } from '@/lib/auth/auth'
import { prisma } from '@/lib/database/prisma'

export const metadata: Metadata = { title: 'Create account' }

export default async function SignUpPage() {
  const first = (await prisma.user.count()) === 0
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create your account</h1>
      <p className="mb-6 text-sm text-dim">Free, local and private — your progress is stored on this computer.</p>
      {first && <p className="mb-4 rounded-md border border-signal/40 bg-signal/10 px-3 py-2 text-xs text-signal">This is the first account on this install, so it will become the administrator.</p>}
      <AuthForm mode="sign-up" google={googleEnabled} />
    </>
  )
}
