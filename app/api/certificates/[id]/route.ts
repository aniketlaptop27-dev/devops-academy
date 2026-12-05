import { headers } from 'next/headers'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/database/prisma'
import { certificatePdf } from '@/lib/certificates/pdf'
import { serverEnv } from '@/lib/env/server'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return new Response('Please sign in.', { status: 401 })
  const cert = await prisma.certificate.findUnique({ where: { id: (await params).id }, include: { user: true } })
  if (!cert || cert.userId !== session.user.id) return new Response('Not found.', { status: 404 })
  const bytes = await certificatePdf({ name: cert.user.name, title: cert.title, serial: cert.serial, issuedAt: cert.issuedAt, verifyUrl: `${serverEnv().APP_URL}/verify/${cert.serial}` })
  return new Response(Buffer.from(bytes), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="devops-academy-${cert.serial}.pdf"`, 'cache-control': 'private, no-store' } })
}
