'use client'
import { useEffect, useId, useState } from 'react'
import { useTheme } from 'next-themes'

export function Mermaid({ chart }: { chart: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { resolvedTheme } = useTheme()
  const [svg, setSvg] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: resolvedTheme === 'light' ? 'default' : 'dark',
          // Natural size keeps text readable; wide diagrams scroll horizontally instead of shrinking.
          flowchart: { useMaxWidth: false },
          sequence: { useMaxWidth: false },
          gitGraph: { useMaxWidth: false },
        })
        const { svg } = await mermaid.render(`m${id}`, chart)
        if (!cancelled) setSvg(svg)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [chart, id, resolvedTheme])
  if (failed)
    return (
      <pre className="my-4 overflow-x-auto rounded-lg border border-line bg-surface-2 p-4 text-xs">
        {chart}
      </pre>
    )
  return (
    <div className="my-4 overflow-x-auto rounded-lg border border-line bg-surface p-4">
      {svg ? <div className="mx-auto w-fit" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="h-32 animate-pulse rounded bg-surface-2" />}
    </div>
  )
}
