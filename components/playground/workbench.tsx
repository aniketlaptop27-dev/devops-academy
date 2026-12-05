'use client'
import { useState, useTransition } from 'react'
import { CheckCircle2, Lightbulb, RotateCcw, XCircle } from 'lucide-react'
import { checkPlayground } from '@/lib/actions/playground'
import { Button, Card, Callout } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'
import { Terminal } from './terminal'
import type { InitialState } from '@/lib/validation/content'

type Result = { passed: boolean; results: { passed: boolean; message: string }[] }

export function Workbench(props: { exerciseId: string; kind: string; initial?: InitialState; starterCode?: string | null; hint?: string | null; expectedCommand?: string | null; explanation: string; language?: string; passedBefore: boolean }) {
  const [commands, setCommands] = useState<string[]>([])
  const [text, setText] = useState(props.starterCode ?? '')
  const [resetKey, setResetKey] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [showAnswer, setShowAnswer] = useState(false)
  const [pending, start] = useTransition()
  const editor = props.kind === 'editor'

  const check = () => start(async () => setResult(await checkPlayground(props.exerciseId, commands, editor ? text : undefined)))
  const reset = () => {
    setResult(null)
    if (editor) setText(props.starterCode ?? '')
    else setResetKey((k) => k + 1)
  }

  return (
    <div className="flex flex-col gap-4">
      {editor ? (
        <div className="overflow-hidden rounded-lg border border-line bg-[#0a0d12]">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 font-mono text-xs text-[#64717f]">
            <span>{props.language ?? 'yaml'} editor</span>
            <span>{text.split('\n').length} lines</span>
          </div>
          <div className="flex font-mono text-[13px] leading-[1.6]">
            <div aria-hidden className="select-none border-r border-white/10 px-2 py-3 text-right text-[#475260]">
              {text.split('\n').map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault()
                  const el = e.currentTarget
                  const { selectionStart: a, selectionEnd: b } = el
                  setText(text.slice(0, a) + '  ' + text.slice(b))
                  requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2))
                }
              }}
              spellCheck={false}
              className="min-h-[380px] flex-1 resize-y bg-transparent p-3 text-[#d6dde5] caret-[#6ea8fe] outline-none"
              aria-label="Code editor"
              maxLength={20000}
            />
          </div>
        </div>
      ) : (
        <Terminal initial={props.initial} onCommandsChange={setCommands} resetKey={resetKey} />
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={check} disabled={pending || (!editor && !commands.length)}>
          {pending ? 'Checking…' : 'Check my work'}
        </Button>
        <Button variant="secondary" onClick={reset}>
          <RotateCcw className="size-4" /> Reset
        </Button>
        {props.hint && (
          <Button variant="ghost" onClick={() => setShowHint((h) => !h)}>
            <Lightbulb className="size-4" /> {showHint ? 'Hide hint' : 'Hint'}
          </Button>
        )}
        {props.expectedCommand && (
          <Button variant="ghost" onClick={() => setShowAnswer((h) => !h)}>
            {showAnswer ? 'Hide solution' : 'Show a solution'}
          </Button>
        )}
      </div>
      {showHint && props.hint && <Callout title="Hint">{props.hint}</Callout>}
      {showAnswer && props.expectedCommand && (
        <Callout title="One possible solution">
          <code className="font-mono whitespace-pre-wrap text-ink">{props.expectedCommand}</code>
        </Callout>
      )}
      {result && (
        <Card className={result.passed ? 'border-ok/50 p-4' : 'border-bad/40 p-4'}>
          <div className={`mb-2 font-medium ${result.passed ? 'text-ok' : 'text-bad'}`}>{result.passed ? 'All checks passed!' : 'Not quite yet — keep going.'}</div>
          <ul className="flex flex-col gap-1 text-sm">
            {result.results.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                {r.passed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-bad" />}
                <span className={r.passed ? 'text-dim' : ''}>{r.message}</span>
              </li>
            ))}
          </ul>
          {result.passed && (
            <div className="mt-4 border-t border-line pt-3">
              <Markdown className="text-sm">{props.explanation}</Markdown>
            </div>
          )}
        </Card>
      )}
      {props.passedBefore && !result && <p className="text-xs text-ok">You have already passed this exercise. Practise again any time.</p>}
    </div>
  )
}
