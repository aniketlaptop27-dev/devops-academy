'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/lib/auth/client'
import { Button, Input, Label } from '@/components/ui'

export function AuthForm({ mode, google }: { mode: 'sign-in' | 'sign-up'; google: boolean }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const name = String(form.get('name') ?? '').trim()
    if (mode === 'sign-up' && name.length < 2) return setError('Please enter your name.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    setPending(true)
    const res = mode === 'sign-in' ? await authClient.signIn.email({ email, password }) : await authClient.signUp.email({ email, password, name })
    setPending(false)
    if (res.error) {
      const status = res.error.status
      setError(status === 429 ? 'Too many attempts. Please wait a minute and try again.' : (res.error.message ?? 'Something went wrong. Please try again.'))
      return
    }
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {mode === 'sign-up' && (
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" autoComplete="name" required maxLength={80} />
          </div>
        )}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} required minLength={8} maxLength={128} />
          {mode === 'sign-up' && <p className="mt-1 text-xs text-faint">At least 8 characters.</p>}
        </div>
        {error && (
          <p role="alert" className="rounded-md border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </Button>
      </form>
      {google && (
        <>
          <div className="flex items-center gap-3 text-xs text-faint">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <Button variant="secondary" type="button" onClick={() => authClient.signIn.social({ provider: 'google', callbackURL: '/dashboard' })}>
            Continue with Google
          </Button>
        </>
      )}
      <p className="text-center text-sm text-dim">
        {mode === 'sign-in' ? (
          <>
            New here? <Link href="/sign-up" className="text-accent hover:underline">Create an account</Link>
          </>
        ) : (
          <>
            Already have an account? <Link href="/sign-in" className="text-accent hover:underline">Sign in</Link>
          </>
        )}
      </p>
    </div>
  )
}
