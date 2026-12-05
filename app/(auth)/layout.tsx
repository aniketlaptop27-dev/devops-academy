import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Infinity as Logo } from 'lucide-react'
import { getCurrentUser } from '@/lib/auth/session'

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect('/dashboard')
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-md bg-accent text-accent-ink">
            <Logo className="size-4" />
          </span>
          DevOps Academy
        </Link>
        <div className="rounded-xl border border-line bg-surface p-6">{children}</div>
      </div>
    </div>
  )
}
