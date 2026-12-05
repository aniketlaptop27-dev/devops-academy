import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/database/prisma'
import { strings } from '@/lib/json'
import { Card, PageHeader } from '@/components/ui'
import { AdminNav } from '@/components/admin/admin-nav'
import { NewQuestion, QuestionRow } from '@/components/admin/question-editor'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Admin · Questions' }

export default async function AdminQuestions({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const courses = await prisma.course.findMany({ orderBy: { order: 'asc' }, select: { id: true, slug: true, title: true, _count: { select: { questions: true } } } })
  const sp = await searchParams
  const course = courses.find((c) => c.slug === sp.course) ?? courses[0]
  const questions = course ? await prisma.question.findMany({ where: { courseId: course.id }, orderBy: { key: 'asc' }, include: { answers: { orderBy: { order: 'asc' } } } }) : []
  const list = courses.map((c) => ({ id: c.id, title: c.title }))
  return (
    <>
      <PageHeader eyebrow="Admin" title="Question bank" description="Questions feed course quizzes, daily quizzes, weekly assessments and the final exam." />
      <AdminNav active="/admin/questions" />
      <div className="mb-6 flex flex-wrap gap-2">
        {courses.map((c) => (
          <Link key={c.id} href={`/admin/questions?course=${c.slug}`} className={cn('rounded-full border px-3 py-1 text-xs', c.id === course?.id ? 'border-accent text-accent' : 'border-line text-dim hover:text-ink')}>
            {c.title} <span className="text-faint">{c._count.questions}</span>
          </Link>
        ))}
      </div>
      {course && (
        <>
          <Card className="mb-6 p-5">
            <NewQuestion courses={list} courseId={course.id} />
          </Card>
          <Card className="divide-y divide-line">
            {questions.map((q) => (
              <QuestionRow
                key={q.id}
                courses={list}
                draft={{ id: q.id, courseId: q.courseId ?? course.id, type: q.type, topic: q.topic, difficulty: q.difficulty, prompt: q.prompt, codeSnippet: q.codeSnippet ?? '', codeLanguage: q.codeLanguage ?? '', options: q.answers.map((a) => ({ text: a.text, isCorrect: a.isCorrect })), accepted: strings(q.acceptedAnswers), explanation: q.explanation }}
              />
            ))}
            {!questions.length && <p className="p-6 text-center text-sm text-dim">No questions for this course yet.</p>}
          </Card>
        </>
      )}
    </>
  )
}
