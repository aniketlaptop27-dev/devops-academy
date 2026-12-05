import Form from 'next/form'
import { Search } from 'lucide-react'
import { requireUser } from '@/lib/auth/session'
import { MobileNav, Sidebar } from '@/components/layout/sidebar'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { UserMenu } from '@/components/layout/user-menu'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const isAdmin = user.role === 'admin'
  return (
    <div className="flex min-h-dvh">
      <Sidebar isAdmin={isAdmin} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur sm:px-6">
          <MobileNav isAdmin={isAdmin} />
          <Form action="/search" className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
            <input name="q" type="search" placeholder="Search courses, lessons, commands…" className="h-9 w-full rounded-md border border-line bg-surface pr-3 pl-9 text-sm placeholder:text-faint focus:border-accent focus:outline-none" aria-label="Search" />
          </Form>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <UserMenu name={user.name} email={user.email} role={user.role} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      </div>
    </div>
  )
}
