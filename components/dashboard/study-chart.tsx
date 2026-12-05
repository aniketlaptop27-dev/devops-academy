'use client'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

/** SVG attributes can't resolve CSS variables, so read the theme tokens once mounted. */
function useTokens() {
  const [t, setT] = useState({ accent: '#6ea8fe', line: '#232c38', faint: '#64717f', surface: '#11161d', ink: '#e6edf3' })
  useEffect(() => {
    const read = () => {
      const cs = getComputedStyle(document.documentElement)
      const v = (n: string, f: string) => cs.getPropertyValue(n).trim() || f
      setT({ accent: v('--color-accent', '#6ea8fe'), line: v('--color-line', '#232c38'), faint: v('--color-faint', '#64717f'), surface: v('--color-surface', '#11161d'), ink: v('--color-ink', '#e6edf3') })
    }
    read()
    const obs = new MutationObserver(read)
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  return t
}

export function StudyChart({ data }: { data: { date: string; minutes: number }[] }) {
  const t = useTokens()
  const rows = data.map((d) => ({ ...d, label: new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }))
  return (
    <div className="h-48 w-full" role="img" aria-label={`Study minutes per day over the last ${data.length} days`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
          <CartesianGrid vertical={false} stroke={t.line} />
          <XAxis dataKey="label" tick={{ fill: t.faint, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tick={{ fill: t.faint, fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: t.line, opacity: 0.4 }} contentStyle={{ background: t.surface, border: `1px solid ${t.line}`, borderRadius: 8, fontSize: 12 }} labelStyle={{ color: t.ink }} formatter={(v) => [`${v} min`, 'Study time']} />
          <Bar dataKey="minutes" fill={t.accent} radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
