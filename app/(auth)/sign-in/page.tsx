import type { Metadata } from 'next'
import { AuthForm } from '@/components/auth/auth-form'
import { googleEnabled } from '@/lib/auth/auth'

export const metadata: Metadata = { title: 'Sign in' }

export default function SignInPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Welcome back</h1>
      <p className="mb-6 text-sm text-dim">Sign in to continue learning.</p>
      <AuthForm mode="sign-in" google={googleEnabled} />
    </>
  )
}
