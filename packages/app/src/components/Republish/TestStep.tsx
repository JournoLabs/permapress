import { useMemo, useState, type FC } from 'react'
import { Check, X } from 'lucide-react'
import { Button, underlineActionClass } from '~/components/ui/button'
import type { Candidate, MigrationTest, TestResult } from '~/helpers/republishApi'
import { testSuggestions } from '~/helpers/republishView'
import { ANSWER_LABEL, testAnswer } from '~/helpers/testAnswer'

/** What a test run says, in the step's words (UX §4). */
function testOutcome(run: MigrationTest['run']): { worked: boolean; fixInSetup: boolean; text: string } {
  const { kind, reason } = testAnswer({ run })
  return {
    worked: kind !== 'fail',
    // A failed read and an empty field are the map's; a held name is decided under Authors.
    fixInSetup: kind === 'fail' || (kind === 'hold' && !run.heldAuthor?.trim()),
    text: reason ? `${ANSWER_LABEL[kind]}: ${reason}` : ANSWER_LABEL[kind],
  }
}

type Props = {
  candidates: Candidate[]
  tests: MigrationTest[]
  busy: boolean
  onTest: (candidateIds: number[], onResult: (r: TestResult, candidateId: number) => void) => Promise<unknown>
  /** Opens 0123's guest on a result: Plan, Page, HTML and Source. Absent where there is no map (no Setup). */
  onOpen?: (result: TestResult) => void
  /** Opens Setup's Shape step with this post as the sample. */
  onOpenInSetup?: (candidateId: number) => void
}

/**
 * UX §4: only a test maps a body, and approval needs one since the map last changed. The step
 * suggests posts from what Inspect saw; none is ticked for the author.
 */
const TestStep: FC<Props> = ({ candidates, tests, busy, onTest, onOpen, onOpenInSetup }) => {
  const [ticked, setTicked] = useState<Set<number>>(new Set())
  // This visit's results keep the item the map read, for the guest.
  const [results, setResults] = useState<Map<number, TestResult>>(new Map())
  const [running, setRunning] = useState(false)
  const suggestions = useMemo(() => testSuggestions(candidates, tests), [candidates, tests])
  const byId = useMemo(() => new Map(candidates.map((c) => [c.id, c])), [candidates])
  const since = tests.filter((t) => t.sinceMapChange)
  const before = tests.filter((t) => !t.sinceMapChange)

  const run = async () => {
    setRunning(true)
    try {
      await onTest([...ticked], (r, id) => setResults((prev) => new Map(prev).set(id, r)))
      setTicked(new Set())
    } finally {
      setRunning(false)
    }
  }

  const list = (rows: MigrationTest[]) => (
    <ul className="mt-2 list-none p-0">
      {rows.map((t) => {
        const c = t.candidateId != null ? byId.get(t.candidateId) : undefined
        const outcome = testOutcome(t.run)
        const result = t.candidateId != null ? results.get(t.candidateId) : undefined
        return (
          <li key={t.run.id} className="flex items-baseline gap-3 border-t border-line py-2 text-[13px] first:border-t-0">
            {outcome.worked ? (
              <Check className="size-3.5 shrink-0 self-center text-ink" aria-hidden />
            ) : (
              <X className="size-3.5 shrink-0 self-center text-ink" aria-hidden />
            )}
            <span className="min-w-0 flex-1 truncate">{c?.title || t.run.itemTitle || 'Untitled'}</span>
            <span className="max-w-[18rem] shrink-0 truncate text-[12.5px] text-ink-3">{outcome.text}</span>
            {result && onOpen ? (
              <button type="button" className={underlineActionClass} onClick={() => onOpen(result)}>
                Open
              </button>
            ) : null}
            {outcome.fixInSetup && t.candidateId != null && onOpenInSetup ? (
              <button type="button" className={underlineActionClass} onClick={() => onOpenInSetup(t.candidateId!)}>
                Open in Setup
              </button>
            ) : null}
          </li>
        )
      })}
    </ul>
  )

  return (
    <div className="max-w-2xl text-[13.5px] text-ink">
      <p className="m-0 text-ink-2">
        Test the map on a few posts before you publish. A test shows the post exactly as it would publish, and publishes
        nothing.
      </p>

      {suggestions.length ? (
        <>
          <h3 className="mt-5 text-[12.5px] font-semibold text-ink-3">Suggested</h3>
          <ul className="mt-2 list-none p-0">
            {suggestions.map((s) => (
              <li key={s.candidate.id} className="flex items-baseline gap-3 py-1 text-[13px]">
                <input
                  type="checkbox"
                  className="mt-0.5 size-3.5 shrink-0 accent-ink"
                  checked={ticked.has(s.candidate.id)}
                  disabled={busy || running}
                  aria-label={`Test ${s.candidate.title || s.candidate.url}`}
                  onChange={(e) =>
                    setTicked((prev) => {
                      const next = new Set(prev)
                      if (e.target.checked) next.add(s.candidate.id)
                      else next.delete(s.candidate.id)
                      return next
                    })
                  }
                />
                <span className="w-32 shrink-0 text-ink-2">{s.label}</span>
                <span className="min-w-0 flex-1 truncate">
                  {s.candidate.title || 'Untitled'}
                  {s.detail ? <span className="text-ink-3"> · {s.detail}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={busy || running || ticked.size === 0} onClick={() => void run()}>
          {running ? 'Testing…' : `Test ${ticked.size === 1 ? '1 post' : `${ticked.size} posts`}`}
        </Button>
      </div>

      {since.length ? (
        <>
          <h3 className="mt-6 text-[12.5px] font-semibold text-ink-3">Tested since the map changed</h3>
          {list(since)}
        </>
      ) : null}
      {before.length ? (
        <>
          <h3 className="mt-6 text-[12.5px] font-semibold text-ink-3">Tested before the map changed</h3>
          {list(before)}
        </>
      ) : null}
    </div>
  )
}

export default TestStep
