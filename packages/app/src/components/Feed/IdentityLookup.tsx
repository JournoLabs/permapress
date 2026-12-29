import { type FC, type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_LOOKUP_SEPARATORS,
  lookupKey,
  normalizeLookupKey,
  splitLookupValue,
  type LookupSeparator,
} from '@seedprotocol/mapping'
import { Button, inkVerbClass } from '~/components/ui/button'
import { AuthorSlots, quietButton } from '~/components/Feed/AuthorSlots'
import { createIdentity } from '~/helpers/createIdentity'
import {
  bylineOf,
  lookupEntryFor,
  namedParts,
  suggestIdentityFor,
  suggestJointFor,
  upsertLookupEntry,
  type FeedAuthorName,
  type JointSuggestion,
  type LookupEntry,
} from '~/helpers/feedMapLookup'
import {
  offeredUnassignedModes,
  unassignedAuthorFact,
  type UnassignedAuthor,
  type UnassignedAuthorMode,
} from '~/helpers/unassignedAuthor'
import { useFeature } from '~/helpers/features'
import { outcomeToast } from '~/helpers/toast'
import { useSupportSession } from '~/support/SupportSessionContext'
import { identityForRef, type OwnedIdentity } from '~/hooks/useOwnedIdentityRows'
import { cn } from '~/lib/utils'

const FOLD = 8
const FIND_PAST = 12

const linkButton = cn(inkVerbClass, 'disabled:cursor-not-allowed disabled:opacity-50')

const MODE_LABEL: Record<UnassignedAuthorMode, string> = {
  hold: 'hold the item for me',
  as_identity: 'publish it as',
  name_only: 'publish it with the name only',
  as_stand_in: 'publish it under a new kept byline',
}

const SEPARATOR_LABEL: Record<LookupSeparator, string> = { and: '“ and ”', '&': '“ & ”', ',': '“, ”' }

type Props = {
  /** Every name the loaded feed holds (feedAuthorNames). */
  feedNames: FeedAuthorName[]
  /** Names runs are held for, with how many items each holds (0184). */
  heldNames: Map<string, { value: string; items: number }>
  entries: LookupEntry[]
  onChange: (entries: LookupEntry[]) => void
  /** The authors edge's split (0245): empty looks up whole names only. */
  split: LookupSeparator[]
  /** A map edit, saved with the map (0185). */
  onSplitChange: (separators: LookupSeparator[] | null) => void
  unassigned: UnassignedAuthor
  onUnassignedChange: (next: UnassignedAuthor) => void
  /**
   * The feed's authors list is saved, so a change is written at once, and a draft identity is
   * published from a confirm rather than by Save. *New identity for each* is offered only before.
   */
  saved: boolean
  disabled?: boolean
  /** From `useOwnedIdentityRows`, read once by the page. */
  identities: OwnedIdentity[]
}

type Row = {
  key: string
  value: string
  items: number
  held: number
  entry?: LookupEntry
  /** A name with no entry of its own that the split breaks up: its parts are rows (0245). */
  parts?: string[]
}

/**
 * The authors lookup (0183): every name the feed holds, one row per name, each crediting the
 * identities it names (0244) or not. With split on, a joint name the list doesn't hold is looked
 * up by its parts (0245). Then the 0184 sentence for a name nobody assigned.
 */
const IdentityLookup: FC<Props> = ({
  feedNames,
  heldNames,
  entries,
  onChange,
  split,
  onSplitChange,
  unassigned,
  onUnassignedChange,
  saved,
  disabled,
  identities,
}) => {
  const support = useSupportSession()
  const standIns = useFeature('stand-ins')
  const claims = useFeature('stand-in-claims') && standIns
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [addValue, setAddValue] = useState('')
  // Split rows the author gave their own entry before naming anyone on it.
  const [kept, setKept] = useState<string[]>([])

  const rows = useMemo(() => {
    const byKey = new Map<string, Row>()
    const put = (value: string, items: number, parts?: string[]) => {
      const key = lookupKey(value)
      if (!key) return
      const seen = byKey.get(key)
      if (seen) {
        seen.items = Math.max(seen.items, items)
        return
      }
      byKey.set(key, { key, value: normalizeLookupKey(value), items, held: 0, parts })
    }
    const splits = (value: string) => {
      if (split.length === 0 || lookupEntryFor(entries, value) || kept.includes(lookupKey(value))) {
        return undefined
      }
      const parts = splitLookupValue(value, split)
      return parts.length > 1 ? parts : undefined
    }
    for (const name of feedNames) {
      const parts = splits(name.value)
      put(name.value, name.items, parts)
      for (const part of parts ?? []) put(part, name.items)
    }
    for (const held of heldNames.values()) put(held.value, 0)
    for (const entry of entries) put(entry.value, 0)
    for (const value of added) put(value, 0)
    for (const row of byKey.values()) {
      row.entry = lookupEntryFor(entries, row.value)
      row.held = heldNames.get(row.key)?.items ?? 0
    }
    return [...byKey.values()]
  }, [added, entries, feedNames, heldNames, kept, split])

  const partsAssigned = (row: Row) =>
    (row.parts ?? []).every((part) => lookupEntryFor(entries, part))
  const isWaiting = (row: Row) => (row.parts ? !partsAssigned(row) : !row.entry)

  // Waiting on you first: held, then unassigned, then assigned. The order is fixed when the
  // list first draws, so assigning a name never moves its row from under the pointer (0183).
  const orderRef = useRef<string[] | null>(null)
  const ordered = useMemo(() => {
    const rank = (row: Row) => (row.held > 0 ? 0 : isWaiting(row) ? 1 : 2)
    if (!orderRef.current && rows.length > 0) {
      orderRef.current = [...rows].sort((a, b) => rank(a) - rank(b)).map((row) => row.key)
    }
    const order = orderRef.current ?? []
    const known = rows.filter((row) => order.includes(row.key))
    known.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    const late = rows.filter((row) => !order.includes(row.key))
    return [...late.filter((row) => row.held > 0), ...known, ...late.filter((row) => row.held === 0)]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows])

  // Names are the rows a person is assigned on; a split row is read through its parts.
  const nameRows = rows.filter((row) => !row.parts)
  const unassignedRows = ordered.filter((row) => !row.parts && !row.entry)
  const jointFor = useCallback(
    (row: Row) =>
      row.entry || row.parts ? undefined : suggestJointFor(row.value, identities, entries),
    [entries, identities],
  )
  const suggestionFor = useCallback(
    (row: Row) =>
      row.entry || row.parts || jointFor(row) ? undefined : suggestIdentityFor(row.value, identities),
    [identities, jointFor],
  )
  const bulkable = unassignedRows.filter(
    (row) => row.held === 0 && !suggestionFor(row) && !jointFor(row) && namedParts(row.value).length < 2,
  )

  const nameOf = (ref: string) => identityForRef(identities, ref)?.name ?? ''
  const q = query.trim().toLowerCase()
  const filtered = q
    ? ordered.filter((row) => {
        const names = (row.entry?.refs ?? []).map(nameOf).join(' ')
        return row.value.toLowerCase().includes(q) || names.toLowerCase().includes(q)
      })
    : ordered
  // Rows waiting on you are always above the fold (0138).
  const fold = Math.max(FOLD, unassignedRows.length)
  const shown = showAll || q ? filtered : filtered.slice(0, fold)

  const assign = useCallback(
    (value: string, refs: string[]) => onChange(upsertLookupEntry(entries, value, refs)),
    [entries, onChange],
  )

  const createDraft = useCallback(async (name: string): Promise<string | undefined> => {
    setBusy(true)
    setError(null)
    try {
      return (await createIdentity({ displayName: normalizeLookupKey(name) })).seedLocalId
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t create that identity.')
      return undefined
    } finally {
      setBusy(false)
    }
  }, [])

  /** One click for a joint suggestion: drafts for the people who are new, then the whole list. */
  const applyJoint = useCallback(
    async (row: Row, joint: JointSuggestion<OwnedIdentity>) => {
      if (joint.sameAs) return assign(row.value, joint.sameAs.refs)
      const refs: string[] = []
      let made = 0
      for (const { part, identity } of joint.parts) {
        const ref = identity?.ref ?? (await createDraft(part))
        if (!ref) return
        if (!identity) made += 1
        refs.push(ref)
      }
      assign(row.value, refs)
      if (made > 0) {
        outcomeToast(
          `${made} draft identit${made === 1 ? 'y' : 'ies'} named from the feed.${saved ? '' : ' Published when you Save.'}`,
        )
      }
    },
    [assign, createDraft, saved],
  )

  const createForEach = useCallback(async () => {
    setBusy(true)
    setError(null)
    let next = entries
    let made = 0
    try {
      for (const row of bulkable) {
        const { seedLocalId } = await createIdentity({ displayName: row.value })
        next = upsertLookupEntry(next, row.value, [seedLocalId])
        made += 1
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t create every identity.')
    } finally {
      if (made > 0) {
        onChange(next)
        outcomeToast(
          `${made} draft identit${made === 1 ? 'y' : 'ies'} named from the feed. Published when you Save.`,
        )
      }
      setBusy(false)
    }
  }, [bulkable, entries, onChange])

  /** A split row becomes a name of its own, crediting whoever its parts name now (0245). */
  const keepWhole = useCallback(
    (row: Row) => {
      const refs = (row.parts ?? []).flatMap((part) => lookupEntryFor(entries, part)?.refs ?? [])
      setKept((prev) => [...prev, row.key])
      if (refs.length > 0) assign(row.value, refs)
    },
    [assign, entries],
  )

  const addName = useCallback(() => {
    const value = normalizeLookupKey(addValue)
    if (!value) return
    setAdded((prev) => [...prev, value])
    setAdding(false)
    setAddValue('')
  }, [addValue])

  const toggleSeparator = (sep: LookupSeparator) => {
    const next = split.includes(sep) ? split.filter((s) => s !== sep) : [...split, sep]
    onSplitChange(next.length > 0 ? next : null)
  }
  const splitCount = rows.filter((row) => row.parts).length

  const published = identities.filter((identity) => identity.published)
  const fallback = identityForRef(identities, unassigned.ref)
  const head = unassignedRows.length
    ? `${nameRows.length} name${nameRows.length === 1 ? '' : 's'} in this feed · ${unassignedRows.length} not assigned.`
    : nameRows.length
      ? `${nameRows.length} name${nameRows.length === 1 ? '' : 's'} in this feed · all assigned.`
      : 'No item in the loaded feed names an author.'

  const jointLine = (row: Row, joint: JointSuggestion<OwnedIdentity>) => {
    const k = joint.parts.length
    const people = joint.parts.map(({ part, identity }, i) => (
      <span key={i}>
        {i > 0 ? (i === k - 1 ? ' and ' : ', ') : null}
        {identity ? (
          <>
            <b className="text-ink">{identity.name}</b>
            {lookupKey(identity.name) !== lookupKey(part) ? ` (“${part}”)` : null}
            {joint.kind === 'mixed'
              ? identity.published
                ? ', an identity you own'
                : ', a draft identity'
              : null}
          </>
        ) : (
          <>
            <b className="text-ink">{part}</b>, who isn’t one of your identities yet
          </>
        )}
      </span>
    ))
    const action =
      joint.kind === 'sameAs'
        ? `Assign ${bylineOf(joint.parts.map(({ identity, part }) => identity?.name ?? part))}`
        : k === 2
          ? 'Assign both'
          : `Assign all ${k}`
    // Support can't make the new people's identities (0219).
    if (joint.kind === 'mixed' && support.active) return null
    return (
      <p className="text-[12px] text-ink-3 sm:col-start-3">
        {joint.kind === 'sameAs' ? (
          <>The same people as “{joint.sameAs!.value}”, in this name’s order. </>
        ) : joint.kind === 'owned' ? (
          <>Looks like {k} people you own: {people}. </>
        ) : (
          <>Looks like {people}. </>
        )}
        <button
          type="button"
          className={linkButton}
          disabled={disabled || busy}
          onClick={() => void applyJoint(row, joint)}
        >
          {action}
        </button>
      </p>
    )
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-3">
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[13.5px] text-ink">
          <span>Look up each name</span>
          <select
            aria-label="How author names are looked up"
            className="imprint-field w-auto py-1"
            value={split.length > 0 ? 'split' : 'whole'}
            disabled={disabled}
            onChange={(e) =>
              onSplitChange(e.target.value === 'split' ? [...DEFAULT_LOOKUP_SEPARATORS] : null)
            }
          >
            <option value="whole">as the feed prints it</option>
            <option value="split">split, then lookup</option>
          </select>
        </p>
        {split.length > 0 ? (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-3">
              <span>Split a name at</span>
              {(Object.keys(SEPARATOR_LABEL) as LookupSeparator[]).map((sep) => (
                <button
                  key={sep}
                  type="button"
                  aria-pressed={split.includes(sep)}
                  disabled={disabled}
                  onClick={() => toggleSeparator(sep)}
                  className={
                    split.includes(sep)
                      ? 'rounded-full border border-ink px-2 py-0.5 font-bold text-ink'
                      : 'rounded-full border border-line px-2 py-0.5 text-ink-3 hover:text-ink'
                  }
                >
                  {SEPARATOR_LABEL[sep]}
                </button>
              ))}
            </div>
            <p className="mt-1.5 max-w-xl text-[12.5px] text-ink-3">
              Each part is looked up on its own row, so a pair the feed hasn’t printed yet publishes
              once both people are on the list. A name with its own entry is never split.{' '}
              {splitCount
                ? `${splitCount} name${splitCount === 1 ? '' : 's'} in this feed split.`
                : 'No name in this feed splits.'}
            </p>
          </>
        ) : null}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2.5">
        <p className="min-w-56 flex-1 text-[12.5px] text-ink-3">{head}</p>
        {rows.length > FIND_PAST ? (
          <input
            type="search"
            className="w-40 border-0 border-b border-field bg-transparent px-0.5 py-1 text-[12.5px] focus:border-ink focus:outline-none"
            placeholder="Find a name"
            aria-label="Find a name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        ) : null}
        {!saved && !support.active && bulkable.length > 1 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || busy}
            onClick={() => void createForEach()}
          >
            New identity for each ({bulkable.length})
          </Button>
        ) : null}
      </div>

      <ul className="m-0 list-none border-t border-rule p-0">
        {shown.map((row) => {
          const meta: ReactNode =
            row.held > 0 ? (
              <b className="text-ink">
                Holding {row.held} item{row.held === 1 ? '' : 's'}
              </b>
            ) : row.items > 0 ? (
              `${row.items} item${row.items === 1 ? '' : 's'} in the feed${row.parts ? ' · split' : ''}`
            ) : (
              'Not in the feed yet'
            )
          const name = (
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-bold tracking-tight text-ink">
                {row.value}
              </div>
              <div className="text-[12px] text-ink-3">{meta}</div>
            </div>
          )
          const grid =
            'grid grid-cols-1 items-start gap-x-3 gap-y-1 border-b border-rule py-2.5 sm:grid-cols-[minmax(9rem,1fr)_1.25rem_minmax(13rem,1.25fr)]'
          if (row.parts) {
            return (
              <li key={row.key} className={grid}>
                {name}
                <span className="hidden pt-0.5 text-center text-[12.5px] text-ink-3 sm:block">is</span>
                <div className="min-w-0 text-[13.5px]">
                  {row.parts.map((part, i) => {
                    const refs = lookupEntryFor(entries, part)?.refs ?? []
                    return (
                      <span key={part}>
                        {i > 0 ? <span className="text-ink-3"> and </span> : null}
                        {refs.length ? (
                          <span className="text-ink">{bylineOf(refs.map((ref) => nameOf(ref) || part))}</span>
                        ) : (
                          <span className="text-ink-3">“{part}” · not assigned</span>
                        )}
                      </span>
                    )
                  })}
                  <div>
                    <button
                      type="button"
                      className={quietButton}
                      disabled={disabled}
                      onClick={() => keepWhole(row)}
                    >
                      Give it its own entry
                    </button>
                  </div>
                </div>
              </li>
            )
          }
          const joint = jointFor(row)
          const suggestion = suggestionFor(row)
          const refs = row.entry?.refs ?? []
          const others = refs.length
            ? nameRows.filter(
                (other) =>
                  other.key !== row.key && other.entry?.refs.some((ref) => refs.includes(ref)),
              )
            : []
          return (
            <li key={row.key} className={grid}>
              {name}
              <span className="hidden pt-1.5 text-center text-[12.5px] text-ink-3 sm:block">is</span>
              <AuthorSlots
                key={refs.join(' ')}
                value={row.value}
                refs={refs}
                identities={identities}
                suggestion={suggestion}
                suggested={Boolean(joint)}
                disabled={disabled || busy}
                staged={row.held > 0}
                onChange={(next) => assign(row.value, next)}
                onCreate={support.active ? undefined : createDraft}
              />
              {joint ? jointLine(row, joint) : null}
              {suggestion ? (
                <p className="text-[12px] text-ink-3 sm:col-start-3">
                  Looks like{' '}
                  <button
                    type="button"
                    className={linkButton}
                    disabled={disabled || busy}
                    onClick={() => assign(row.value, [suggestion.ref])}
                  >
                    {suggestion.name}
                  </button>
                  , an identity you own.
                </p>
              ) : null}
              {others.length > 0 ? (
                <p className="text-[12px] text-ink-3 sm:col-start-3">
                  Also in {others.slice(0, 2).map((other) => `“${other.value}”`).join(', ')}
                  {others.length > 2 ? ` and ${others.length - 2} more` : ''}.
                </p>
              ) : null}
            </li>
          )
        })}
        {q && filtered.length === 0 ? (
          <li className="border-b border-rule py-2.5 text-[12.5px] text-ink-3">
            No name matches “{query.trim()}”.
          </li>
        ) : null}
      </ul>

      {adding ? (
        <div className="grid grid-cols-1 items-end gap-x-3 gap-y-2 border-b border-rule py-2.5 sm:grid-cols-[minmax(9rem,1fr)_auto]">
          <label className="block">
            <span className="mb-1 block text-[12.5px] font-semibold text-ink-3">
              Name, as the feed prints it
            </span>
            <input
              className="imprint-field"
              value={addValue}
              autoFocus
              onChange={(e) => setAddValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addName()
                }
                if (e.key === 'Escape') setAdding(false)
              }}
            />
          </label>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!addValue.trim()}
              onClick={addName}
            >
              Add
            </Button>
            <button
              type="button"
              className="text-[12.5px] font-semibold text-ink-3 hover:text-ink"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-baseline gap-4">
        {!showAll && !q && filtered.length > shown.length ? (
          <button
            type="button"
            className={cn(inkVerbClass, 'text-[12.5px]')}
            onClick={() => setShowAll(true)}
          >
            Show all {filtered.length}
          </button>
        ) : null}
        {adding ? null : (
          <button
            type="button"
            className="text-[12.5px] font-semibold text-ink-3 hover:text-ink"
            disabled={disabled}
            onClick={() => setAdding(true)}
          >
            Add a name not in the feed yet
          </button>
        )}
      </div>

      <div className="mt-4">
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[14px] text-ink">
          <span>When an author isn’t on this list,</span>
          <select
            aria-label="When an author isn’t on this list"
            className="imprint-field w-auto py-1"
            value={unassigned.mode}
            disabled={disabled}
            onChange={(e) => {
              const mode = e.target.value as UnassignedAuthorMode
              if (mode === 'as_identity') {
                const first = fallback ?? published[0] ?? identities[0]
                onUnassignedChange({ mode, ref: first?.ref, name: first?.name })
              } else {
                onUnassignedChange({ mode })
              }
            }}
          >
            {offeredUnassignedModes(unassigned.mode, claims).map((mode) => (
              <option
                key={mode}
                value={mode}
                disabled={mode === 'as_identity' && identities.length === 0}
              >
                {MODE_LABEL[mode]}
              </option>
            ))}
          </select>
          {unassigned.mode === 'as_identity' ? (
            <select
              aria-label="The identity a name nobody assigned publishes as"
              className="imprint-field w-auto py-1"
              value={fallback?.ref ?? unassigned.ref ?? ''}
              disabled={disabled}
              onChange={(e) => {
                const identity = identities.find((row) => row.ref === e.target.value)
                if (identity) {
                  onUnassignedChange({ mode: 'as_identity', ref: identity.ref, name: identity.name })
                }
              }}
            >
              {identities.map((identity) => (
                <option key={identity.ref} value={identity.ref}>
                  {identity.name}
                  {identity.published ? '' : ' (draft)'}
                </option>
              ))}
            </select>
          ) : null}
          <span>.</span>
        </p>
        <p className="mt-1.5 max-w-xl text-[12.5px] text-ink-3">
          {unassignedAuthorFact(unassigned)}
        </p>
      </div>

      {error ? (
        <p className="mt-2 text-[12.5px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export default IdentityLookup
