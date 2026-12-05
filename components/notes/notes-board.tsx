'use client'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteNote, saveNote } from '@/lib/actions/learning'
import { Badge, Button, Card, Input, Label, Select, Textarea } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'

export type NoteView = { id: string; kind: 'NOTE' | 'COMMAND' | 'SNIPPET'; title: string; body: string; language: string | null; tags: string[]; course: string | null; updatedAt: string }
const KIND = { NOTE: 'Note', COMMAND: 'Command', SNIPPET: 'Snippet' }

export function NotesBoard({ notes, courses }: { notes: NoteView[]; courses: { id: string; title: string }[] }) {
  const [editing, setEditing] = useState<NoteView | 'new' | null>(null)
  const [filter, setFilter] = useState<'ALL' | NoteView['kind']>('ALL')
  const [q, setQ] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const shown = useMemo(() => notes.filter((n) => (filter === 'ALL' || n.kind === filter) && (!q || (n.title + n.body + n.tags.join(' ')).toLowerCase().includes(q.toLowerCase()))), [notes, filter, q])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setEditing('new')}>
          <Plus className="size-4" /> New
        </Button>
        {(['ALL', 'NOTE', 'COMMAND', 'SNIPPET'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded px-2 py-1 text-sm ${filter === k ? 'bg-surface-2 text-ink' : 'text-dim hover:text-ink'}`}>
            {k === 'ALL' ? 'All' : KIND[k] + 's'}
          </button>
        ))}
        <Input className="ml-auto h-8 max-w-56" placeholder="Filter notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter notes" />
      </div>
      {editing && <Editor note={editing === 'new' ? null : editing} courses={courses} onDone={() => { setEditing(null); router.refresh() }} />}
      {!shown.length && !editing && <p className="py-8 text-center text-sm text-dim">No notes yet. Save commands you keep forgetting, snippets you reuse and anything worth remembering.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {shown.map((n) => (
          <Card key={n.id} className="flex flex-col p-4">
            <div className="mb-2 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{n.title}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Badge tone="accent">{KIND[n.kind]}</Badge>
                  {n.course && <Badge>{n.course}</Badge>}
                  {n.tags.map((t) => (
                    <Badge key={t}>#{t}</Badge>
                  ))}
                </div>
              </div>
              <button type="button" onClick={() => setEditing(n)} className="p-1 text-faint hover:text-ink" aria-label="Edit">
                <Pencil className="size-4" />
              </button>
              {confirm === n.id ? (
                <Button size="sm" variant="danger" disabled={pending} onClick={() => start(async () => { await deleteNote(n.id); setConfirm(null); router.refresh() })}>
                  Delete?
                </Button>
              ) : (
                <button type="button" onClick={() => setConfirm(n.id)} className="p-1 text-faint hover:text-bad" aria-label="Delete">
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
            <div className="max-h-64 overflow-y-auto text-sm">{n.kind === 'NOTE' ? <Markdown>{n.body}</Markdown> : <Markdown>{'```' + (n.language ?? (n.kind === 'COMMAND' ? 'bash' : '')) + '\n' + n.body + '\n```'}</Markdown>}</div>
            <div className="mt-auto pt-2 text-xs text-faint">Updated {new Date(n.updatedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</div>
          </Card>
        ))}
      </div>
    </div>
  )
}

function Editor({ note, courses, onDone }: { note: NoteView | null; courses: { id: string; title: string }[]; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <Card className="mb-6 p-5">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const input = {
            title: String(f.get('title')),
            body: String(f.get('body')),
            kind: String(f.get('kind')),
            language: String(f.get('language') ?? ''),
            tags: String(f.get('tags') ?? '').split(',').map((t) => t.trim()).filter(Boolean),
            courseId: String(f.get('courseId') ?? ''),
          }
          start(async () => {
            const r = await saveNote(input, note?.id)
            if (r.ok) onDone()
            else setError(r.error)
          })
        }}
      >
        <div className="sm:col-span-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" defaultValue={note?.title} required maxLength={120} />
        </div>
        <div>
          <Label htmlFor="kind">Type</Label>
          <Select id="kind" name="kind" defaultValue={note?.kind ?? 'NOTE'}>
            <option value="NOTE">Note (Markdown)</option>
            <option value="COMMAND">Command</option>
            <option value="SNIPPET">Code snippet</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="language">Language (snippets)</Label>
          <Input id="language" name="language" defaultValue={note?.language ?? ''} placeholder="bash, yaml, hcl…" maxLength={30} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="body">Content</Label>
          <Textarea id="body" name="body" rows={8} defaultValue={note?.body} required maxLength={20000} className="font-mono text-[13px]" />
        </div>
        <div>
          <Label htmlFor="tags">Tags (comma separated)</Label>
          <Input id="tags" name="tags" defaultValue={note?.tags.join(', ')} maxLength={300} />
        </div>
        <div>
          <Label htmlFor="courseId">Course</Label>
          <Select id="courseId" name="courseId" defaultValue={courses.find((c) => c.title === note?.course)?.id ?? ''}>
            <option value="">None</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </div>
        {error && <p className="text-sm text-bad sm:col-span-2">{error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" disabled={pending}>
            Save
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  )
}
