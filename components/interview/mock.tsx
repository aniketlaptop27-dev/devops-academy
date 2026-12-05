'use client'
import { useState } from 'react'
import { Button, Card, Textarea } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'

type Q = { id: string; question: string; answer: string; level: string; followUps: string[] }
type Rating = 'nailed' | 'partly' | 'missed'

export function MockInterview({ questions, category }: { questions: Q[]; category: string }) {
  const [i, setI] = useState(0)
  const [draft, setDraft] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [ratings, setRatings] = useState<Rating[]>([])
  if (!questions.length) return <p className="text-dim">No questions in this category yet.</p>
  if (ratings.length === questions.length) {
    const score = ratings.filter((r) => r === 'nailed').length + ratings.filter((r) => r === 'partly').length * 0.5
    return (
      <Card className="p-6">
        <h2 className="text-lg font-semibold">Interview finished</h2>
        <p className="mt-2 text-dim">
          Self-assessed score: <span className="font-medium text-ink">{score} / {questions.length}</span>. Revisit the questions you marked as missed and try explaining them out loud — interviewers care about clear reasoning as much as the right answer.
        </p>
        <ul className="mt-4 flex flex-col gap-1 text-sm">
          {questions.map((q, k) => (
            <li key={q.id} className="flex gap-2">
              <span className={ratings[k] === 'nailed' ? 'text-ok' : ratings[k] === 'partly' ? 'text-signal' : 'text-bad'}>●</span>
              {q.question}
            </li>
          ))}
        </ul>
        <Button className="mt-6" onClick={() => location.reload()}>
          New interview ({category})
        </Button>
      </Card>
    )
  }
  const q = questions[i]!
  const rate = (r: Rating) => {
    setRatings([...ratings, r])
    setI(i + 1)
    setDraft('')
    setRevealed(false)
  }
  return (
    <Card className="p-6">
      <div className="mb-3 text-xs text-faint">
        Question {i + 1} of {questions.length} · {q.level.toLowerCase()}
      </div>
      <h2 className="text-lg font-medium text-balance">{q.question}</h2>
      <Textarea className="mt-4" rows={6} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write (or say out loud, then jot down) your answer…" maxLength={5000} />
      {!revealed ? (
        <Button className="mt-4" onClick={() => setRevealed(true)}>
          Show model answer
        </Button>
      ) : (
        <div className="mt-5 border-t border-line pt-5">
          <div className="mb-2 text-sm font-medium">Model answer</div>
          <Markdown className="text-sm">{q.answer}</Markdown>
          {q.followUps.length > 0 && (
            <p className="mt-3 text-sm text-dim">
              <span className="font-medium text-ink">Follow-up to expect: </span>
              {q.followUps[0]}
            </p>
          )}
          <div className="mt-5 text-sm font-medium">How did you do?</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => rate('nailed')}>
              Nailed it
            </Button>
            <Button variant="secondary" size="sm" onClick={() => rate('partly')}>
              Partly
            </Button>
            <Button variant="secondary" size="sm" onClick={() => rate('missed')}>
              Missed it
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
