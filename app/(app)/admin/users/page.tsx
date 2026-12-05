import type { Metadata } from 'next'
import { prisma } from '@/lib/database/prisma'
import { requireAdmin } from '@/lib/auth/session'
import { Card, PageHeader } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { RoleSelect } from '@/components/admin/controls'

export const metadata: Metadata = { title: 'Admin · Users' }

export default async function AdminUsers() {
  const me = await requireAdmin()
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' }, include: { _count: { select: { activities: true, quizAttempts: true } }, challengeEnrollment: { select: { currentDay: true, status: true } } } })
  return (
    <>
      <PageHeader eyebrow="Admin" title="Users" description={`${users.length} accounts.`} />
      <AdminNav active="/admin/users" />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-faint">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">Joined</th>
              <th className="px-4 py-2 font-medium">Activity</th>
              <th className="px-4 py-2 font-medium">Challenge</th>
              <th className="px-4 py-2 font-medium">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2">{u.name}</td>
                <td className="px-4 py-2 text-dim">{u.email}</td>
                <td className="px-4 py-2 text-dim">{u.createdAt.toLocaleDateString('en-GB', { dateStyle: 'medium' })}</td>
                <td className="px-4 py-2 text-dim tabular-nums">
                  {u._count.activities} events · {u._count.quizAttempts} quizzes
                </td>
                <td className="px-4 py-2 text-dim">{u.challengeEnrollment ? `Day ${u.challengeEnrollment.currentDay} · ${u.challengeEnrollment.status.toLowerCase()}` : '—'}</td>
                <td className="px-4 py-2">
                  <RoleSelect userId={u.id} role={u.role} self={u.id === me.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}
