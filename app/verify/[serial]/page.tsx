import type { Metadata } from 'next'
import Link from 'next/link'
import { BadgeCheck, XCircle } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'

export const metadata: Metadata = { title: 'Verify certificate', robots: { index: false } }

export default async function VerifyPage({ params }: { params: Promise<{ serial: string }> }) {
  const serial = (await params).serial.slice(0, 40)
  const cert = await prisma.certificate.findUnique({ where: { serial }, include: { user: { select: { name: true } } } })
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-8 text-center">
        {cert ? (
          <>
            <BadgeCheck className="mx-auto size-10 text-ok" />
            <h1 className="mt-4 text-xl font-semibold">Valid certificate</h1>
            <p className="mt-4 text-dim">
              <span className="font-medium text-ink">{cert.user.name}</span> completed <span className="font-medium text-ink">{cert.title}</span> on {cert.issuedAt.toLocaleDateString('en-GB', { dateStyle: 'long' })}.
            </p>
            <p className="mt-4 font-mono text-xs text-faint">{cert.serial}</p>
          </>
        ) : (
          <>
            <XCircle className="mx-auto size-10 text-bad" />
            <h1 className="mt-4 text-xl font-semibold">Certificate not found</h1>
            <p className="mt-2 text-dim">No certificate with ID {serial} was issued by this DevOps Academy installation.</p>
          </>
        )}
        <p className="mt-6 text-xs text-faint">DevOps Academy certificates confirm completion of course material on this platform. They are not accredited qualifications.</p>
        <Link href="/" className="mt-4 inline-block text-sm text-accent hover:underline">
          DevOps Academy
        </Link>
      </div>
    </div>
  )
}
