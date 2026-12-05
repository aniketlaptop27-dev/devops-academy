'use client'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  // true after hydration, false during server render — avoids a theme icon mismatch
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false)
  const dark = !mounted || resolvedTheme !== 'light'
  return (
    <button type="button" onClick={() => setTheme(dark ? 'light' : 'dark')} className="inline-flex size-9 items-center justify-center rounded-md text-dim hover:bg-surface-2 hover:text-ink" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}
