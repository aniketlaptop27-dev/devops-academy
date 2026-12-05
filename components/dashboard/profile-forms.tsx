'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth/client'
import { updateProfileName } from '@/lib/actions/learning'
import { Button, Input, Label } from '@/components/ui'

export function NameForm({ name }: { name: string }) {
  const [value, setValue] = useState(name)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await updateProfileName(value)
          setMsg(r.ok ? { ok: true, text: 'Saved. Certificates use this name.' } : { ok: false, text: r.error })
          router.refresh()
        })
      }}
    >
      <div>
        <Label htmlFor="name">Display name</Label>
        <Input id="name" value={value} onChange={(e) => setValue(e.target.value)} maxLength={80} required />
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" type="submit" disabled={pending}>
          Save name
        </Button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </form>
  )
}

export function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, setPending] = useState(false)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        const f = new FormData(form)
        const currentPassword = String(f.get('current'))
        const newPassword = String(f.get('next'))
        if (newPassword.length < 8) return setMsg({ ok: false, text: 'New password must be at least 8 characters.' })
        setPending(true)
        const r = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })
        setPending(false)
        if (r.error) setMsg({ ok: false, text: r.error.message ?? 'Could not change password.' })
        else {
          form.reset()
          setMsg({ ok: true, text: 'Password changed. Other devices were signed out.' })
        }
      }}
    >
      <div>
        <Label htmlFor="current">Current password</Label>
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </div>
      <div>
        <Label htmlFor="next">New password</Label>
        <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" type="submit" variant="secondary" disabled={pending}>
          Change password
        </Button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-ok' : 'text-bad'}`}>{msg.text}</span>}
      </div>
    </form>
  )
}
