import type { Metadata } from 'next'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'
import { Card, PageHeader, SectionTitle } from '@/components/ui'
import { NameForm, PasswordForm } from '@/components/dashboard/profile-forms'
import { ThemeToggle } from '@/components/layout/theme-toggle'

export const metadata: Metadata = { title: 'Profile' }

export default async function ProfilePage() {
  const user = await requireUser()
  const [account, record] = await Promise.all([prisma.account.findFirst({ where: { userId: user.id, providerId: 'credential' } }), prisma.user.findUniqueOrThrow({ where: { id: user.id } })])
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader eyebrow="Account" title="Profile & settings" />
      <Card className="mb-6 p-5 text-sm">
        <dl className="grid grid-cols-[120px_1fr] gap-y-2">
          <dt className="text-faint">Email</dt>
          <dd>{user.email}</dd>
          <dt className="text-faint">Role</dt>
          <dd className="capitalize">{user.role}</dd>
          <dt className="text-faint">Member since</dt>
          <dd>{record.createdAt.toLocaleDateString('en-GB', { dateStyle: 'long' })}</dd>
        </dl>
      </Card>
      <SectionTitle>Name</SectionTitle>
      <Card className="mb-6 p-5">
        <NameForm name={user.name} />
      </Card>
      {account && (
        <>
          <SectionTitle>Password</SectionTitle>
          <Card className="mb-6 p-5">
            <PasswordForm />
          </Card>
        </>
      )}
      <SectionTitle>Appearance</SectionTitle>
      <Card className="flex items-center justify-between p-5 text-sm">
        <span className="text-dim">Switch between dark and light themes.</span>
        <ThemeToggle />
      </Card>
    </div>
  )
}
