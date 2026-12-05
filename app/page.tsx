import Link from 'next/link'
import { ArrowRight, Boxes, CalendarCheck, FlaskConical, Infinity as Logo, ListChecks, MessagesSquare, Sparkles, SquareTerminal } from 'lucide-react'
import { prisma } from '@/lib/database/prisma'
import { getCurrentUser } from '@/lib/auth/session'
import { ButtonLink } from '@/components/ui'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { strings } from '@/lib/json'

export const dynamic = 'force-dynamic'

const FEATURES = [
  { icon: CalendarCheck, title: '30-Day DevOps Challenge', body: 'A guided month: notes, commands, an assignment, a checklist and a quiz every day. Sequential or flexible pacing, pause and resume any time.' },
  { icon: SquareTerminal, title: 'Safe practice playground', body: 'A simulated Linux shell, Git repository and Docker host in your browser. Type real commands, get checked instantly — nothing runs on a real server.' },
  { icon: FlaskConical, title: 'Hands-on labs', body: 'Step-by-step labs for your own machine with expected output, common errors and a troubleshooting guide for each.' },
  { icon: Boxes, title: 'Portfolio projects', body: 'Thirteen real projects from a Bash health checker to a GitOps pipeline, each with architecture, files, tests and a README template.' },
  { icon: ListChecks, title: 'Quizzes and exams', body: 'Course quizzes, daily quizzes, weekly assessments and a timed final exam — graded on the server, with explanations for every answer.' },
  { icon: Sparkles, title: 'AI mentor', body: 'Ask about any lesson in beginner or professional mode. It explains, reviews and quizzes you — and never pretends to run commands.' },
]

export default async function Landing() {
  const user = await getCurrentUser()
  const courses = await prisma.course.findMany({ where: { published: true }, orderBy: { order: 'asc' }, select: { slug: true, title: true, tools: true, estimatedHours: true } }).catch(() => [])
  const cta = user ? { href: '/dashboard', label: 'Go to your dashboard' } : { href: '/sign-up', label: 'Start learning — free' }
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex size-7 items-center justify-center rounded-md bg-accent text-accent-ink">
            <Logo className="size-4" />
          </span>
          DevOps Academy
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <ButtonLink href="/dashboard" size="sm">Dashboard</ButtonLink>
          ) : (
            <>
              <ButtonLink href="/sign-in" variant="ghost" size="sm">Sign in</ButtonLink>
              <ButtonLink href="/sign-up" size="sm">Create account</ButtonLink>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 sm:pt-24">
        <div className="max-w-3xl">
          <p className="mb-4 font-mono text-sm text-signal">$ devops --from zero --to job-ready</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">Learn DevOps by doing it, one day at a time.</h1>
          <p className="mt-6 max-w-2xl text-lg text-dim">
            Fifteen courses from Linux to Kubernetes, a structured 30-day challenge, a browser playground for real commands, labs, portfolio projects and an AI mentor — all in one place that runs on your own computer.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={cta.href}>
              {cta.label} <ArrowRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="#curriculum" variant="secondary">See the curriculum</ButtonLink>
          </div>
        </div>

        <div className="mt-16 overflow-hidden rounded-xl border border-line bg-surface font-mono text-[13px] leading-relaxed">
          <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5">
            <span className="size-2.5 rounded-full bg-bad/70" />
            <span className="size-2.5 rounded-full bg-signal/70" />
            <span className="size-2.5 rounded-full bg-ok/70" />
            <span className="ml-3 text-xs text-faint">playground — day 9: git branching (simulated)</span>
          </div>
          <div className="overflow-x-auto p-4 sm:p-5">
            <div><span className="text-ok">student@devops-lab</span>:<span className="text-accent">~/app</span>$ git switch -c feature/healthcheck</div>
            <div className="text-dim">Switched to a new branch &apos;feature/healthcheck&apos;</div>
            <div><span className="text-ok">student@devops-lab</span>:<span className="text-accent">~/app</span>$ echo &quot;curl -f localhost/health&quot; &gt; check.sh &amp;&amp; git add . &amp;&amp; git commit -m &quot;Add health check&quot;</div>
            <div className="text-dim">[feature/healthcheck 3f9a1c2] Add health check</div>
            <div className="text-dim"> 1 file changed</div>
            <div className="mt-2 text-ok">✓ Branch feature/healthcheck exists · ✓ At least 2 commits · ✓ Working tree is clean</div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface/50">
        <div className="mx-auto grid max-w-6xl gap-px px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="p-5">
              <Icon className="mb-3 size-5 text-accent" />
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-dim">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="curriculum" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-20 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">The curriculum</h2>
        <p className="mt-2 max-w-2xl text-dim">Fifteen courses in the order a DevOps engineer actually needs them — every lesson has a narrated video, written notes and official docs.</p>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c, i) => (
            <li key={c.slug} className="flex gap-4 rounded-lg border border-line bg-surface p-4">
              <span className="font-mono text-sm text-faint tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <div className="min-w-0">
                <div className="font-medium">{c.title}</div>
                <div className="mt-1 truncate text-xs text-dim">{strings(c.tools).slice(0, 4).join(' · ')}</div>
              </div>
            </li>
          ))}
          {!courses.length && <li className="text-sm text-dim">Run <code className="font-mono">npm run setup</code> to load the curriculum.</li>}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-xl border border-line bg-surface p-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Day 1 takes about an hour.</h2>
            <p className="mt-1 text-dim">What DevOps is, how software gets delivered, and your first commands.</p>
          </div>
          <ButtonLink href={cta.href}>
            {user ? 'Continue' : 'Start Day 1'} <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-xs text-faint sm:flex-row sm:justify-between sm:px-6">
          <span>DevOps Academy · open-source learning platform · MIT licence</span>
          <span className="flex items-center gap-1">
            <MessagesSquare className="size-3.5" /> Certificates are DevOps Academy completion certificates, not accredited qualifications.
          </span>
        </div>
      </footer>
    </div>
  )
}
