import type { FC } from 'react'
import { gatewayUrlForTx, shortenHex, type DiffRow, type PostDiff } from '@permapress/imprint'

export type PostChangesProps = {
  diff: PostDiff
  date: string
  previousDate: string
  postHref: string
  versionHref: string
  bodyBefore: string | null
  bodyAfter: string | null
}

type Run = { kind: 'same'; rows: Extract<DiffRow, { kind: 'same' }>[] } | { kind: 'changed'; row: Exclude<DiffRow, { kind: 'same' }> }

/** Neighbouring unchanged paragraphs fold as one. */
function runsOf(rows: readonly DiffRow[]): Run[] {
  const runs: Run[] = []
  for (const row of rows) {
    const last = runs[runs.length - 1]
    if (row.kind !== 'same') runs.push({ kind: 'changed', row })
    else if (last?.kind === 'same') last.rows.push(row)
    else runs.push({ kind: 'same', rows: [row] })
  }
  return runs
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const ChangedRow: FC<{ row: Exclude<DiffRow, { kind: 'same' }> }> = ({ row }) => (
  <div className="imprint-diff-row" data-kind={row.kind}>
    <span className="imprint-diff-sign" aria-label={row.kind === 'add' ? 'Added' : 'Removed'}>
      {row.kind === 'add' ? '+' : '−'}
    </span>
    <div>
      {row.label ? <span className="imprint-diff-label">{row.label}</span> : null}
      {row.segments.map((s, i) =>
        !s.changed ? (
          <span key={i}>{s.text}</span>
        ) : row.kind === 'add' ? (
          <ins key={i}>{s.text}</ins>
        ) : (
          <del key={i}>{s.text}</del>
        ),
      )}
    </div>
  </div>
)

const File: FC<{ label: string; tx: string | null }> = ({ label, tx }) =>
  tx ? (
    <div className="record-proof text-[12.5px]">
      <dt className="text-ink-3">{label}</dt>
      <dd>
        <a href={gatewayUrlForTx(tx)} rel="noreferrer" target="_blank" className="font-mono text-[12px] text-ink underline decoration-line underline-offset-2">
          {shortenHex(tx, 5, 4)}
        </a>
      </dd>
    </div>
  ) : null

/** What a Publish changed (0254). Ink only: signs, strikethrough and a grey band, on paper. */
const PostChanges: FC<PostChangesProps> = ({ diff, date, previousDate, postHref, versionHref, bodyBefore, bodyAfter }) => {
  const runs = runsOf(diff.rows)
  const changed = diff.added + diff.removed > 0
  return (
    <article className="mx-auto max-w-[720px] px-5 pb-10 pt-10 sm:px-8">
      <a href={postHref} className="text-[13.5px] font-semibold text-ink-2 hover:text-ink">
        Back to the post
      </a>
      <h1 className="mt-4 text-[25px] font-bold leading-tight tracking-[-0.02em] text-ink">What changed on {date}</h1>
      <p className="mt-2 text-[12.5px] text-ink-2">
        Compared with {previousDate}
        {changed ? ` · ${count(diff.added, 'word')} added, ${count(diff.removed, 'word')} removed` : ''}
      </p>
      <p className="mt-2 text-[12.5px] font-semibold">
        <a href={versionHref} className="text-ink underline decoration-line underline-offset-2">
          Read this version
        </a>
      </p>

      <div className="mt-6">
        {changed ? null : (
          <p className="text-[15px] text-ink-2">The words did not change. The record below shows what did.</p>
        )}
        {runs.map((run, i) =>
          run.kind === 'changed' ? (
            <ChangedRow key={i} row={run.row} />
          ) : (
            <details key={i} className="imprint-diff-fold">
              <summary>{count(run.rows.length, 'paragraph')} unchanged</summary>
              {run.rows.map((row, j) => (
                <p key={j}>{row.text}</p>
              ))}
            </details>
          ),
        )}
      </div>

      {bodyBefore || bodyAfter ? (
        <>
          <div className="record-section font-mono text-[11px] uppercase tracking-[0.04em] text-ink-3">Check both sides</div>
          <dl>
            <File label={`Before, ${previousDate}`} tx={bodyBefore} />
            <File label={`After, ${date}`} tx={bodyAfter} />
          </dl>
        </>
      ) : null}
    </article>
  )
}

export default PostChanges
