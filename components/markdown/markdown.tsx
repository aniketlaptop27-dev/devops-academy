import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { CodeBlock } from './code-block'
import { Mermaid } from './mermaid'
import { cn } from '@/lib/utils'
import type { ReactElement } from 'react'

/**
 * Renders trusted course Markdown and untrusted AI/user Markdown alike.
 * Raw HTML is never rendered (react-markdown escapes it by default; no rehype-raw).
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn('prose-da', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          pre({ children }) {
            const child = children as ReactElement<{ className?: string; children?: unknown }>
            const lang = /language-([\w-]+)/.exec(child?.props?.className ?? '')?.[1]
            if (lang === 'mermaid') return <Mermaid chart={String(child.props.children ?? '').trim()} />
            return <CodeBlock language={lang}>{children}</CodeBlock>
          },
          a({ href, children }) {
            const external = href?.startsWith('http')
            return (
              <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                {children}
              </a>
            )
          },
          table({ children }) {
            return (
              <div className="my-4 overflow-x-auto">
                <table>{children}</table>
              </div>
            )
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
