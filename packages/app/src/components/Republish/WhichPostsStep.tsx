import { useEffect, useMemo, useRef, useState, type FC, type MouseEvent } from 'react'
import type { CanonicalHome } from '@permapress/imprint'
import CanonicalHomeField from '~/components/Form/CanonicalHomeField'
import Toggle from '~/components/Form/Toggle'
import { underlineActionClass } from '~/components/ui/button'
import type { Candidate, Migration, SelectionBody } from '~/helpers/republishApi'
import { formatDayYear } from '~/helpers/republishView'
import { unassignedAuthorBody, type UnassignedAuthor, type UnassignedAuthorMode } from '~/helpers/unassignedAuthor'
import type { OwnedIdentity } from '~/hooks/useOwnedIdentityRows'

type Mode = 'all' | 'window' | 'manual'

const MODE_NAME: Record<Mode, string> = {
  all: 'Every post found',
  window: 'Posts from a date range',
  manual: 'Posts I pick',
}

const MODE_LABEL: Record<UnassignedAuthorMode, string> = {
  hold: 'hold the post for me',
  as_identity: 'publish it as',
  name_only: 'publish it with the name only',
}

const FOLD = 12
const day = (c: Candidate) => c.datePublished?.slice(0, 10) ?? null
const inRange = (c: Candidate, from: string, to: string) => {
  const d = day(c)
  return d != null && (!from || d >= from) && (!to || d <= to)
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

type Props = {
  m: Migration
  candidates: Candidate[]
  publicationName: string
  busy: boolean
  onSelection: (body: SelectionBody) => void
  /** The Re-publish's rule for a name with no entry; the pipeline's when it has none (call 2). */
  unassigned: UnassignedAuthor
  identities: OwnedIdentity[]
  /** How many more posts this Re-publish may approve, from the batch; null until read. */
  remaining: number | null
  home: CanonicalHome
  /** The title's current value: the switch says when the confirm will change it. */
  titleHome: CanonicalHome
  onHome: (home: CanonicalHome) => void
  /** P8's facts, by candidate id. */
  sameTitles: Map<number, string>
  onAssignInSetup: () => void
}

/**
 * UX §3: 0298's switch over one list of the public posts. Its positions are presets for the
 * boxes, which are ink: a selection is not a record (0176). The server keeps the selection; each
 * change goes to it (call 4), and its counts are the ones printed.
 */
const WhichPostsStep: FC<Props> = ({
  m,
  candidates,
  publicationName,
  busy,
  onSelection,
  unassigned,
  identities,
  remaining,
  home,
  titleHome,
  onHome,
  sameTitles,
  onAssignInSetup,
}) => {
  const rows = useMemo(() => candidates.filter((c) => c.state === 'inspected'), [candidates])
  const dated = useMemo(() => rows.map(day).filter((d): d is string => d != null).sort(), [rows])
  const stored = m.selection
  const [mode, setMode] = useState<Mode>(stored?.mode ?? 'all')
  const [from, setFrom] = useState(stored?.mode === 'window' ? stored.from : (dated[0] ?? ''))
  const [to, setTo] = useState(stored?.mode === 'window' ? stored.to : (dated[dated.length - 1] ?? ''))
  const [picked, setPicked] = useState<Set<number>>(
    () => new Set(candidates.filter((c) => c.selected).map((c) => c.id)),
  )
  const [handNote, setHandNote] = useState<{ was: Mode; n: number } | null>(null)
  const [find, setFind] = useState('')
  const [year, setYear] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const lastClicked = useRef<number | null>(null)

  // A new Re-publish (or the first read of its candidates) starts from the server's copy.
  const seeded = useRef<number | null>(null)
  useEffect(() => {
    if (seeded.current === m.id || candidates.length === 0) return
    seeded.current = m.id
    setPicked(new Set(candidates.filter((c) => c.selected).map((c) => c.id)))
  }, [candidates, m.id])

  const ticked = (c: Candidate) => (mode === 'all' ? true : mode === 'window' ? inRange(c, from, to) : picked.has(c.id))
  const tickedByRule = (rule: Mode) =>
    rows.filter((c) => (rule === 'all' ? true : rule === 'window' ? inRange(c, from, to) : picked.has(c.id)))

  const send = (next: { mode: Mode; from?: string; to?: string; picked?: Set<number> }, rule = unassigned) => {
    const author = unassignedAuthorBody(rule)
    const body: SelectionBody =
      next.mode === 'all'
        ? { mode: 'all', ...author }
        : next.mode === 'window'
          ? { mode: 'window', from: next.from ?? from, to: next.to ?? to, ...author }
          : { mode: 'manual', picked: [...(next.picked ?? picked)], ...author }
    onSelection(body)
  }

  const chooseMode = (next: Mode) => {
    setHandNote(null)
    setMode(next)
    // Posts I pick starts empty (UX §3).
    const nextPicked = next === 'manual' ? new Set<number>() : picked
    if (next === 'manual') setPicked(nextPicked)
    send({ mode: next, picked: nextPicked })
  }

  const visible = rows.filter(
    (c) =>
      (!year || day(c)?.startsWith(year)) &&
      (!find.trim() || c.title.toLowerCase().includes(find.trim().toLowerCase())),
  )
  const shown = showAll || find.trim() ? visible : visible.slice(0, FOLD)

  const toggle = (c: Candidate, on: boolean, e: MouseEvent) => {
    const index = visible.findIndex((v) => v.id === c.id)
    const next = new Set(mode === 'manual' ? picked : tickedByRule(mode).map((r) => r.id))
    const run =
      e.shiftKey && lastClicked.current != null
        ? visible.slice(Math.min(lastClicked.current, index), Math.max(lastClicked.current, index) + 1)
        : [c]
    for (const r of run) {
      if (on) next.add(r.id)
      else next.delete(r.id)
    }
    lastClicked.current = index
    if (mode !== 'manual') setHandNote({ was: mode, n: tickedByRule(mode).length })
    setMode('manual')
    setPicked(next)
    send({ mode: 'manual', picked: next })
  }

  const years = [...new Set(dated.map((d) => d.slice(0, 4)))].sort().reverse()
  const n = m.selectionCounts.selected
  const inWindow = rows.filter((c) => inRange(c, from, to)).map(day).filter((d): d is string => d != null).sort()

  // Names in the selection that aren't on the authors list, with their posts (call 2).
  const names = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of candidates) {
      if (c.selected && c.heldName) counts.set(c.heldName, (counts.get(c.heldName) ?? 0) + 1)
    }
    return [...counts].sort((a, b) => b[1] - a[1])
  }, [candidates])
  const namedPosts = names.reduce((sum, [, k]) => sum + k, 0)
  const published = identities.filter((i) => i.published && i.seedUid)

  const setRule = (next: UnassignedAuthor) => send({ mode, from, to, picked }, next)

  return (
    <div className="max-w-2xl text-[13.5px] text-ink">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-semibold">Publish</span>
        <Toggle<Mode>
          label="Which posts"
          value={mode}
          disabled={busy}
          onChange={chooseMode}
          options={(['all', 'window', 'manual'] as Mode[]).map((value) => ({ value, label: MODE_NAME[value] }))}
        />
      </div>

      {mode === 'window' ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
          <span>From</span>
          <input
            type="date"
            className="imprint-field w-auto py-1"
            value={from}
            disabled={busy}
            onChange={(e) => {
              setFrom(e.target.value)
              send({ mode: 'window', from: e.target.value })
            }}
          />
          <span>to</span>
          <input
            type="date"
            className="imprint-field w-auto py-1"
            value={to}
            disabled={busy}
            onChange={(e) => {
              setTo(e.target.value)
              send({ mode: 'window', to: e.target.value })
            }}
          />
        </div>
      ) : null}

      {mode === 'manual' ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-[12.5px]">
          <button
            type="button"
            className={underlineActionClass}
            disabled={busy}
            onClick={() => {
              const next = new Set([...picked, ...visible.map((c) => c.id)])
              setPicked(next)
              send({ mode: 'manual', picked: next })
            }}
          >
            Tick all
          </button>
          <button
            type="button"
            className={underlineActionClass}
            disabled={busy}
            onClick={() => {
              const next = new Set([...picked].filter((id) => !visible.some((c) => c.id === id)))
              setPicked(next)
              send({ mode: 'manual', picked: next })
            }}
          >
            Clear
          </button>
          {years.length > 1 ? (
            <span className="flex flex-wrap gap-1">
              {[null, ...years].map((y) => (
                <button
                  key={y ?? 'all'}
                  type="button"
                  aria-pressed={year === y}
                  className={`rounded-full px-2 py-0.5 ${year === y ? 'bg-ink text-white' : 'text-ink-3 hover:text-ink'}`}
                  onClick={() => setYear(y)}
                >
                  {y ?? 'All years'}
                </button>
              ))}
            </span>
          ) : null}
        </div>
      ) : null}

      {handNote ? (
        <p className="mt-3 text-[12.5px] text-ink-3">
          You changed the selection by hand. {MODE_NAME[handNote.was]} would tick {handNote.n}.
        </p>
      ) : null}

      {rows.length > FOLD ? (
        <input
          type="search"
          className="imprint-field mt-4"
          placeholder="Find a post"
          aria-label="Find a post"
          value={find}
          onChange={(e) => setFind(e.target.value)}
        />
      ) : null}

      <ul className="mt-3 list-none p-0">
        {shown.map((c) => (
          <li key={c.id} className="flex items-baseline gap-3 border-t border-line py-2 text-[13px] first:border-t-0">
            <input
              type="checkbox"
              className="mt-0.5 size-3.5 shrink-0 accent-ink"
              checked={ticked(c)}
              disabled={busy}
              aria-label={`Publish ${c.title || c.url}`}
              onClick={(e) => toggle(c, (e.target as HTMLInputElement).checked, e)}
              onChange={() => undefined}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{c.title || 'Untitled'}</span>
              {sameTitles.get(c.id) ? <span className="block text-[12px] text-ink-3">{sameTitles.get(c.id)}</span> : null}
            </span>
            <span className="shrink-0 whitespace-nowrap text-[12px] text-ink-3">
              {c.datePublished ? formatDayYear(c.datePublished) : 'No date'}
            </span>
          </li>
        ))}
      </ul>
      {!showAll && !find.trim() && visible.length > FOLD ? (
        <button type="button" className={`${underlineActionClass} mt-1`} onClick={() => setShowAll(true)}>
          Show all {visible.length}
        </button>
      ) : null}

      <div className="mt-5 space-y-1 text-[13px]" aria-live="polite">
        <p className="m-0">
          {mode === 'window' && inWindow.length
            ? `${plural(n, 'post')} from ${formatDayYear(inWindow[0]!)} to ${formatDayYear(inWindow[inWindow.length - 1]!)}.`
            : `${plural(n, 'post')}.`}
        </p>
        {mode === 'window' && m.selectionCounts.undated ? (
          <p className="m-0 text-[12.5px] text-ink-3">
            {plural(m.selectionCounts.undated, 'post')} {m.selectionCounts.undated === 1 ? 'has' : 'have'} no date on{' '}
            {m.site}. A date range can’t include them; pick them by hand.
          </p>
        ) : null}
        {m.selectionCounts.unknownPicked ? (
          <p className="m-0 text-[12.5px] text-ink-3">
            Includes {plural(m.selectionCounts.unknownPicked, 'post')} that looked cut short.
          </p>
        ) : null}
        {remaining != null && n > remaining ? (
          <p className="m-0 text-[12.5px] text-ink-2">
            A Re-publish can publish up to {remaining} posts at once. Untick some, or publish these and approve the
            rest after.
          </p>
        ) : null}
      </div>

      {n > 0 ? (
        <div className="mt-6 border-t border-line pt-5">
          <p className="m-0">
            {plural(n, 'post')} will be published to {publicationName}, each as its own post, dated as {m.site} dates it.
          </p>
          {names.length ? (
            <div className="mt-4">
              <p className="m-0">
                {plural(names.length, 'name')} in these posts {names.length === 1 ? 'isn’t' : 'aren’t'} on the authors
                list ({plural(namedPosts, 'post')}). For these,{' '}
                <select
                  aria-label="When a name isn’t on the authors list"
                  className="imprint-field inline-block w-auto py-1"
                  value={unassigned.mode}
                  disabled={busy}
                  onChange={(e) => {
                    const mode = e.target.value as UnassignedAuthorMode
                    const first = published[0]
                    setRule(
                      mode === 'as_identity'
                        ? { mode, ref: unassigned.ref ?? first?.seedUid, name: unassigned.name ?? first?.name }
                        : { mode },
                    )
                  }}
                >
                  {(Object.keys(MODE_LABEL) as UnassignedAuthorMode[]).map((value) => (
                    <option key={value} value={value} disabled={value === 'as_identity' && published.length === 0}>
                      {MODE_LABEL[value]}
                    </option>
                  ))}
                </select>
                {unassigned.mode === 'as_identity' ? (
                  <>
                    {' '}
                    <select
                      aria-label="The identity those posts publish as"
                      className="imprint-field inline-block w-auto py-1"
                      value={unassigned.ref ?? ''}
                      disabled={busy}
                      onChange={(e) => {
                        const pick = published.find((i) => i.seedUid === e.target.value)
                        setRule({ mode: 'as_identity', ref: pick?.seedUid, name: pick?.name })
                      }}
                    >
                      {published.map((i) => (
                        <option key={i.seedUid} value={i.seedUid}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  </>
                ) : null}
                .
              </p>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
                {names.map(([name, k]) => (
                  <span key={name}>
                    {name} · {plural(k, 'post')}
                  </span>
                ))}
                <button type="button" className={underlineActionClass} onClick={onAssignInSetup}>
                  Assign in Setup
                </button>
              </p>
              {unassigned.mode === 'hold' ? (
                <p className="mt-2 text-[12.5px] text-ink-3">
                  {plural(namedPosts, 'post')} will wait for you; the rest publish without waiting.
                </p>
              ) : null}
            </div>
          ) : null}
          <p className="mt-4 text-ink-2">
            Each is public and permanent. Anyone can read it, on PermaPress and on the network it’s stored on. Unpublish
            takes a page off PermaPress; a copy stays on the network.
          </p>
        </div>
      ) : null}

      <div className="mt-6 border-t border-line pt-5">
        <CanonicalHomeField
          value={home}
          siteLabel={m.site}
          titleName={publicationName}
          onChange={onHome}
          disabled={busy}
          when={
            home !== titleHome
              ? home === 'source'
                ? `This changes ${publicationName}: its posts from ${m.site} will name ${m.site} as home.`
                : `This changes ${publicationName}: its posts will name ${publicationName} as home.`
              : undefined
          }
        />
      </div>
    </div>
  )
}

export default WhichPostsStep
