'use server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/database/prisma'
import { requireUser } from '@/lib/auth/session'

export async function deleteConversation(id: string) {
  const user = await requireUser()
  const c = await prisma.aIConversation.findUnique({ where: { id } })
  if (c && c.userId === user.id) await prisma.aIConversation.delete({ where: { id } })
  revalidatePath('/mentor')
}
