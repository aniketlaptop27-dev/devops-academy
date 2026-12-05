'use client'
import { useRouter } from 'next/navigation'
import { Checklist } from '@/components/learn/checklist'
import { saveDayChecklist } from '@/lib/actions/learning'

export function DayChecklist({ day, items, initial, disabled, hasQuiz }: { day: number; items: string[]; initial: number[]; disabled?: boolean; hasQuiz: boolean }) {
  const router = useRouter()
  return (
    <Checklist
      items={items}
      initial={initial}
      disabled={disabled}
      completeText={`Day ${day} complete!`}
      save={async (done) => {
        const r = await saveDayChecklist(day, done)
        if (!r.ok) return r
        if (r.complete) router.refresh()
        const waitingOnQuiz = done.length === items.length && hasQuiz && !r.quizPassed
        return { ok: true, complete: r.complete, message: waitingOnQuiz ? 'Checklist done — pass the daily quiz to complete the day.' : undefined }
      }}
    />
  )
}
