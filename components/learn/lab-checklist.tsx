'use client'
import { Checklist } from './checklist'
import { saveLabChecklist } from '@/lib/actions/learning'

export function LabChecklist({ labId, items, initial }: { labId: string; items: string[]; initial: number[] }) {
  return <Checklist items={items} initial={initial} completeText="Lab complete!" save={(done) => saveLabChecklist(labId, done)} />
}
