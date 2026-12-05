'use client'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useState, useTransition } from 'react'
import { toggleBookmark } from '@/lib/actions/learning'
import { Button } from '@/components/ui'

export function BookmarkButton({ targetType, targetId, initial }: { targetType: string; targetId: string; initial: boolean }) {
  const [on, setOn] = useState(initial)
  const [pending, start] = useTransition()
  return (
    <Button variant="secondary" size="sm" disabled={pending} onClick={() => start(async () => setOn((await toggleBookmark(targetType, targetId)).bookmarked))} aria-pressed={on}>
      {on ? <BookmarkCheck className="size-4 text-accent" /> : <Bookmark className="size-4" />}
      {on ? 'Bookmarked' : 'Bookmark'}
    </Button>
  )
}
