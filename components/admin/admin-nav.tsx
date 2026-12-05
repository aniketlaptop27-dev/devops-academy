import Link from 'next/link'

const LINKS = [
  ['/admin', 'Analytics'],
  ['/admin/content', 'Courses & lessons'],
  ['/admin/challenge', 'Challenge days'],
  ['/admin/questions', 'Questions'],
  ['/admin/users', 'Users'],
  ['/admin/ai', 'AI content'],
] as const

export function AdminNav({ active }: { active: string }) {
  return (
    <nav className="mb-8 flex flex-wrap gap-1 border-b border-line pb-3" aria-label="Admin">
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className={`rounded-md px-3 py-1.5 text-sm ${active === href ? 'bg-surface-2 text-ink' : 'text-dim hover:text-ink'}`}>
          {label}
        </Link>
      ))}
    </nav>
  )
}
