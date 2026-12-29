import { type FC, type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import {
  DEFAULT_LOOKUP_SEPARATORS,
  lookupKey,
  normalizeLookupKey,
  type LookupSeparator,
} from '@seedprotocol/mapping'
import { UNNAMED } from '@permapress/imprint'
import { Button, underlineActionClass } from '~/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Switch } from '~/components/ui/switch'
import { Seal } from '~/components/imprint'
import { useStandInClaims } from '~/claim/useStandInClaims'
import { IdentityAvatar } from '~/components/Identity/IdentityAvatar'
import { keptByLine, NO_KEEPER_FACT } from '~/components/Feed/AuthorSlots'
import { identityForRef, type OwnedIdentity, type StandInKeeper } from '~/hooks/useOwnedIdentityRows'
import {
  authorListOrder,
  authorNames,
  startingPeople,
  suggestedRefs,
  type AuthorName,
  type PersonRow,
} from '~/helpers/authorsSection'
import { createIdentity } from '~/helpers/createIdentity'
import { useFeature } from '~/helpers/features'
import {
  offeredUnassignedModes,
  unassignedAuthorFact,
  type UnassignedAuthor,
  type UnassignedAuthorMode,
} from '~/helpers/unassignedAuthor'
import {
  bylineOf,
  namedParts,
  removeLookupEntry,
  suggestIdentityFor,
  upsertLookupEntry,
  type FeedAuthorName,
  type LookupEntry,
} from '~/helpers/feedMapLookup'
import { useSupportSession } from '~/support/SupportSessionContext'

const FOLD = 8
const FIND_PAST = 12

const MODE_LABEL: Record<Exclude<UnassignedAuthorMode, 'as_identity'>, string> = {
  hold: 'Hold the item until it points to someone',
  name_only: 'Publish with the name as printed',
  as_stand_in: 'Publish under a new kept byline',
}

type Props = {
  /** Every name the loaded feed holds (feedAuthorNames). */
  feedNames: FeedAuthorName[]
  /** Names runs are held for, with how many items each holds (0184). */
  heldNames: Map<string, { value: string; items: number }>
  entries: LookupEntry[]
  /** Writes the entries; the host publishes new identities and asks about held items (0185, 0248). */
  onChange: (entries: LookupEntry[]) => void
  /** The authors edge's split (0245): empty looks up whole names only. */
  split: LookupSeparator[]
  /** A map edit, saved with the map (0185). */
  onSplitChange: (separators: LookupSeparator[] | null) => void
  unassigned: UnassignedAuthor
  onUnassignedChange: (next: UnassignedAuthor) => void
  /** Whether the saved map has this lookup: new identities publish when picked then, at Save before. */
  saved: boolean
  disabled?: boolean
  /** From `useOwnedIdentityRows`, read once by the page. */
  identities: OwnedIdentity[]
  /**
   * Who keeps a new stand-in, null until there is a publication (0246). Absent while stand-ins are
   * off: the picker makes an identity instead.
   */
  keeper?: StandInKeeper | null
  /** The author a feed test held an item for: drawn past the fold and a search, and marked. */
  focusName?: string | null
}

const itemCount = (n: number) => `${n} item${n === 1 ? '' : 's'}`

const Avatars: FC<{ people: OwnedIdentity[] }> = ({ people }) =>
  people.length === 0 ? (
    <span aria-hidden className="size-6 shrink-0 rounded-full border-[1.5px] border-dashed border-line" />
  ) : (
    <span className="flex shrink-0">
      {people.slice(0, 3).map((person, i) => (
        <span key={person.ref} className={`rounded-full ring-2 ring-paper ${i > 0 ? '-ml-2' : ''}`}>
          <IdentityAvatar identityId={person.seedLocalId || person.seedUid} width={24} height={24} />
        </span>
      ))}
    </span>
  )

const Chip: FC<{ children: ReactNode }> = ({ children }) => (
  <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">{children}</span>
)

type MenuProps = {
  /** The name a new identity or stand-in would take; empty offers none. */
  part: string
  current: string[]
  identities: OwnedIdentity[]
  saved: boolean
  canCreate: boolean
  keeper?: StandInKeeper | null
  onIdentity: (ref: string) => void
  onNew: () => void
  /** Point to nobody: offered only when the name points somewhere. */
  onClear?: () => void
}

/** The identities a name or a person can point to (0294). */
const IdentityMenu: FC<MenuProps> = ({ part, current, identities, saved, canCreate, keeper, onIdentity, onNew, onClear }) => {
  const suggestion = part ? suggestIdentityFor(part, identities) : undefined
  const exists = identities.some((identity) => lookupKey(identity.name) === lookupKey(part))
  const rest = identities.filter((identity) => identity.ref !== suggestion?.ref)
  // Stand-ins are listed apart from who the owner is, where the owner can make them (0246).
  const standIns = keeper === undefined ? [] : rest.filter((identity) => identity.keptFor)
  const own = standIns.length > 0 ? rest.filter((identity) => !identity.keptFor) : rest
  const option = (identity: OwnedIdentity) => (
    <CommandItem key={identity.ref} value={identity.ref} keywords={[identity.name]} onSelect={() => onIdentity(identity.ref)}>
      <IdentityAvatar identityId={identity.seedLocalId || identity.seedUid} width={20} height={20} />
      <span className="ml-2 truncate">{identity.name}</span>
      {identity.published ? <Seal size={15} className="ml-1.5 shrink-0" /> : null}
      {current.includes(identity.ref) ? <Check className="ml-auto h-4 w-4 text-ink" /> : null}
    </CommandItem>
  )
  return (
    <Command>
      {identities.length > 6 ? <CommandInput placeholder="Search identities" /> : null}
      <CommandList>
        <CommandEmpty>No identity matches.</CommandEmpty>
        {suggestion ? <CommandGroup heading="Suggested">{option(suggestion)}</CommandGroup> : null}
        {own.length > 0 ? <CommandGroup heading="Your identities">{own.map(option)}</CommandGroup> : null}
        {standIns.length > 0 ? <CommandGroup heading="Kept bylines">{standIns.map(option)}</CommandGroup> : null}
      </CommandList>
      {!part || exists ? null : canCreate && keeper === null ? (
        <p className="border-t border-rule px-3 py-2.5 text-[12.5px] text-ink-3">{NO_KEEPER_FACT}</p>
      ) : canCreate ? (
        <button type="button" className="block w-full border-t border-rule px-3 py-2.5 text-left hover:bg-wash" onClick={onNew}>
          <span className="block text-[13.5px] font-bold text-ink">
            New {keeper ? 'kept byline' : 'identity'} “{part}”
          </span>
          <span className="block text-[12px] text-ink-3">
            {keeper ? keptByLine(keeper, part) : 'For someone without one yet.'} Published {saved ? 'when you choose it' : 'when you save'}.
          </span>
        </button>
      ) : (
        <p className="border-t border-rule px-3 py-2.5 text-[12.5px] text-ink-3">The owner creates publications and identities.</p>
      )}
      {onClear ? (
        <button
          type="button"
          className="w-full border-t border-rule px-3 py-2 text-left text-[12.5px] text-ink-3 hover:bg-wash hover:text-ink"
          onClick={onClear}
        >
          Point to nobody
        </button>
      ) : null}
    </Command>
  )
}

type PersonPickerProps = {
  row: PersonRow
  identities: OwnedIdentity[]
  saved: boolean
  canCreate: boolean
  keeper?: StandInKeeper | null
  disabled?: boolean
  onPick: (row: PersonRow) => void
}

/** One person of an author that names several, inside that author's menu (0294). */
const PersonPicker: FC<PersonPickerProps> = ({ row, identities, saved, canCreate, keeper, disabled, onPick }) => {
  const [open, setOpen] = useState(false)
  const { choice, part } = row
  const picked = choice.kind === 'identity' ? identityForRef(identities, choice.ref) : undefined
  const pick = (next: PersonRow) => {
    setOpen(false)
    onPick(next)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={`Who is ${part || 'this person'}`}
          disabled={disabled}
          className={`flex min-h-9 w-full items-center gap-2 rounded-lg border bg-paper px-2.5 py-1.5 text-left text-[13px] disabled:opacity-50 ${
            choice.kind === 'none' ? 'border-dashed border-line text-ink-3' : 'border-field text-ink hover:border-ink'
          }`}
        >
          <span className="min-w-0 flex-1 truncate font-semibold">
            {choice.kind === 'new' ? `New ${keeper ? 'kept byline' : 'identity'} “${part}”` : picked ? picked.name : `Choose who “${part}” is`}
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-3" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0 shadow-none" align="start">
        <IdentityMenu
          part={part}
          current={choice.kind === 'identity' ? [choice.ref] : []}
          identities={identities}
          saved={saved}
          canCreate={canCreate}
          keeper={keeper}
          onIdentity={(ref) => pick({ part, choice: { kind: 'identity', ref, suggested: false } })}
          onNew={() => pick({ part, choice: { kind: 'new' } })}
        />
      </PopoverContent>
    </Popover>
  )
}

type TargetProps = {
  name: AuthorName
  entries: LookupEntry[]
  identities: OwnedIdentity[]
  saved: boolean
  canCreate: boolean
  keeper?: StandInKeeper | null
  disabled?: boolean
  /** The identity whose live claim answers for the stand-in this name points to (0348). */
  claimedBy?: string
  onPoint: (refs: string[] | null) => void
}

/** The right side of a row: the identity this author points to, and the menu to change it (0294). */
const Target: FC<TargetProps> = ({ name, entries, identities, saved, canCreate, keeper, disabled, claimedBy, onPoint }) => {
  const [open, setOpen] = useState(false)
  const [people, setPeople] = useState<PersonRow[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refs = name.entry?.refs ?? []
  const pointed = refs.map((ref) => identityForRef(identities, ref)).filter((p): p is OwnedIdentity => Boolean(p))
  const suggested = suggestedRefs(name.value, identities, entries)
  const suggestedPeople = suggested
    .map((ref) => identityForRef(identities, ref))
    .filter((p): p is OwnedIdentity => Boolean(p))
  // An author that names several people picks each of them in the menu.
  const joint = startingPeople(name.value, identities, entries).length > 1

  const openMenu = (next: boolean) => {
    if (next) {
      setPeople(startingPeople(name.value, identities, entries))
      setError(null)
    }
    setOpen(next)
  }

  // A new identity is a draft made at the pick; the host publishes it before a saved pipeline names it.
  const point = async (rows: PersonRow[]) => {
    setBusy(true)
    setError(null)
    try {
      const next: string[] = []
      for (const row of rows) {
        if (row.choice.kind === 'identity') next.push(row.choice.ref)
        else if (row.choice.kind === 'new') {
          const displayName = normalizeLookupKey(row.part)
          next.push((await createIdentity({ displayName, keptFor: keeper?.ref })).seedLocalId)
        }
      }
      setOpen(false)
      onPoint(next.filter((ref, i) => next.indexOf(ref) === i))
    } catch (err) {
      setError(err instanceof Error ? err.message : keeper ? 'Couldn’t create that kept byline.' : 'Couldn’t create that identity.')
    } finally {
      setBusy(false)
    }
  }

  const held = name.held > 0 ? <Chip>{name.entry ? `${name.held} held` : `Holding ${name.held}`}</Chip> : null
  const only = pointed.length === 1 ? pointed[0]! : undefined
  const draft = only && !only.published
  const kind = only?.keptFor ? 'kept byline' : 'identity'
  const face = name.entry ? (
    <>
      <Avatars people={pointed} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-ink">
          {bylineOf(refs.map((ref) => identityForRef(identities, ref)?.name ?? 'an identity on another device'))}
        </span>
        {refs.length > 1 ? (
          <span className="block truncate text-[11.5px] text-ink-3">{refs.length} people</span>
        ) : draft ? (
          <span className="block truncate text-[11.5px] text-ink-3">
            {saved ? `Draft ${kind}` : `New ${kind} · published when you save`}
          </span>
        ) : claimedBy ? (
          <span className="block truncate text-[11.5px] text-ink-3">Claimed by {claimedBy}</span>
        ) : only?.keptFor ? (
          <span className="block truncate text-[11.5px] text-ink-3">
            {keeper?.ref === only.keptFor ? `Byline kept by ${keeper.name}` : 'Kept byline'}
          </span>
        ) : null}
      </span>
      {pointed.length === 1 && pointed[0]!.published ? <Seal size={15} className="shrink-0" /> : null}
      {held}
    </>
  ) : suggested.length > 0 ? (
    <>
      <Avatars people={suggestedPeople} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink-2">{bylineOf(suggestedPeople.map((p) => p.name))}</span>
        <span className="block truncate text-[11.5px] text-ink-3">
          {suggested.length > 1
            ? `Suggested · ${suggested.length} people`
            : lookupKey(suggestedPeople[0]?.name ?? '') === lookupKey(name.value)
              ? 'Suggested'
              : 'Suggested · looks like this name'}
        </span>
      </span>
      {held}
    </>
  ) : (
    <>
      <Avatars people={[]} />
      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink-3">Choose an identity</span>
      {held}
    </>
  )

  const menu = joint ? (
    <div>
      <p className="px-3 pb-1 pt-2.5 text-[12px] text-ink-3">This author names {people.length} people.</p>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1.5 px-3 pb-3">
        {people.map((row, k) => (
          <PersonRowPicker
            key={k}
            lead={k === 0 ? 'is' : 'and'}
            row={row}
            identities={identities}
            saved={saved}
            canCreate={canCreate}
            keeper={keeper}
            disabled={disabled || busy}
            onPick={(next) => setPeople((prev) => prev.map((r, j) => (j === k ? next : r)))}
          />
        ))}
      </div>
      {error ? (
        <p className="px-3 pb-2 text-[12.5px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3 border-t border-rule px-3 py-2">
        <Button
          type="button"
          variant="outline"
          size="chip"
          disabled={disabled || busy || !people.every((row) => row.choice.kind !== 'none')}
          onClick={() => void point(people)}
        >
          {busy ? 'Saving…' : 'Done'}
        </Button>
        {name.entry ? (
          <button
            type="button"
            className={`ml-auto text-[12.5px] ${underlineActionClass}`}
            onClick={() => {
              setOpen(false)
              onPoint(null)
            }}
          >
            Point to nobody
          </button>
        ) : null}
      </div>
    </div>
  ) : (
    <>
      <IdentityMenu
        part={name.value}
        current={refs}
        identities={identities}
        saved={saved}
        canCreate={canCreate}
        keeper={keeper}
        onIdentity={(ref) => void point([{ part: name.value, choice: { kind: 'identity', ref, suggested: false } }])}
        onNew={() => void point([{ part: name.value, choice: { kind: 'new' } }])}
        onClear={
          name.entry
            ? () => {
                setOpen(false)
                onPoint(null)
              }
            : undefined
        }
      />
      {error ? (
        <p className="border-t border-rule px-3 py-2 text-[12.5px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )

  const triggerClass = `flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-left disabled:opacity-50 ${
    !name.entry && suggested.length === 0 ? 'border border-dashed border-line hover:border-ink' : 'hover:bg-wash'
  }`

  return (
    <Popover open={open} onOpenChange={openMenu}>
      {!name.entry && suggested.length > 0 ? (
        <div className="flex min-h-11 min-w-0 items-center gap-2 px-2 py-1.5">
          {face}
          <Button
            type="button"
            variant="outline"
            size="chip"
            className="border-ink font-bold"
            disabled={disabled}
            onClick={() => onPoint(suggested)}
          >
            Use
          </Button>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Choose another identity for ${name.value}`}
              disabled={disabled}
              className="rounded p-1 text-ink-3 hover:bg-wash hover:text-ink disabled:opacity-50"
            >
              <ChevronDown className="size-3.5" aria-hidden />
            </button>
          </PopoverTrigger>
        </div>
      ) : (
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-label={`Identity for ${name.value}`}
            disabled={disabled}
            className={triggerClass}
          >
            {face}
            <ChevronDown className="size-3.5 shrink-0 text-ink-3" aria-hidden />
          </button>
        </PopoverTrigger>
      )}
      <PopoverContent className="w-80 p-0 shadow-none" align="end">
        {menu}
      </PopoverContent>
    </Popover>
  )
}

const PersonRowPicker: FC<PersonPickerProps & { lead: string }> = ({ lead, ...props }) => (
  <>
    <span className="text-[12px] text-ink-3">{lead}</span>
    <PersonPicker {...props} />
  </>
)

type FallbackProps = {
  unassigned: UnassignedAuthor
  identities: OwnedIdentity[]
  /** Whether a stand-in can be claimed here. */
  claims: boolean
  disabled?: boolean
  onChange: (next: UnassignedAuthor) => void
}

/** What an item does when its author points to nobody yet (0184), as one menu (0294). */
const FallbackMenu: FC<FallbackProps> = ({ unassigned, identities, claims, disabled, onChange }) => {
  const [open, setOpen] = useState(false)
  const fallback = identityForRef(identities, unassigned.ref)
  const label =
    unassigned.mode === 'as_identity'
      ? `Publish as ${fallback?.name ?? unassigned.name ?? 'an identity'}`
      : MODE_LABEL[unassigned.mode]
  const choose = (next: UnassignedAuthor) => {
    setOpen(false)
    onChange(next)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label="When a new author appears in the feed"
          disabled={disabled}
          className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-field bg-paper px-2.5 py-1.5 text-left text-[13px] font-semibold text-ink hover:border-ink disabled:opacity-50"
        >
          <span className="truncate">{label}</span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-3" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 shadow-none" align="end">
        <Command>
          <CommandList>
            <CommandGroup>
              {offeredUnassignedModes(unassigned.mode, claims)
                .filter((mode) => mode !== 'as_identity')
                .map((mode) => (
                  <CommandItem key={mode} value={mode} onSelect={() => choose({ mode })}>
                    <span>{MODE_LABEL[mode]}</span>
                    {unassigned.mode === mode ? <Check className="ml-auto h-4 w-4 text-ink" /> : null}
                  </CommandItem>
                ))}
            </CommandGroup>
            {identities.length > 0 ? (
              <CommandGroup heading="Publish as">
                {identities.map((identity) => (
                  <CommandItem
                    key={identity.ref}
                    value={identity.ref}
                    keywords={[identity.name]}
                    onSelect={() => choose({ mode: 'as_identity', ref: identity.ref, name: identity.name })}
                  >
                    <IdentityAvatar identityId={identity.seedLocalId || identity.seedUid} width={20} height={20} />
                    <span className="ml-2 truncate">{identity.name}</span>
                    {identity.published ? <Seal size={15} className="ml-1.5 shrink-0" /> : null}
                    {unassigned.mode === 'as_identity' && unassigned.ref === identity.ref ? (
                      <Check className="ml-auto h-4 w-4 text-ink" />
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/**
 * The authors section (0294): every author the feed prints, as the feed prints it, each pointing
 * to an identity through a menu on its row. Writes the same `{ value, refs }` entries as
 * IdentityLookup, through the same host (0185, 0248).
 */
const AuthorsSection: FC<Props> = ({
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
  keeper,
  focusName = null,
}) => {
  const support = useSupportSession()
  const claims = useFeature('stand-in-claims') && keeper !== undefined
  // The stand-ins these names point to; the entries keep naming them while a claim is live (0348).
  const standInOf = (entry: LookupEntry | undefined) => {
    const only = entry?.refs.length === 1 ? identityForRef(identities, entry.refs[0]!) : undefined
    return claims && only?.keptFor && only.published ? only.seedUid : undefined
  }
  const claimed = useStandInClaims([...new Set(entries.flatMap((entry) => standInOf(entry) ?? []))])
  const claimedBy = (entry: LookupEntry | undefined) => {
    const claim = claimed.claims.get(standInOf(entry) ?? '')
    if (!claim || claim === 'failed' || claim.state.kind !== 'claimed') return undefined
    return claim.claimer?.name ?? UNNAMED.Identity
  }
  const splitLabel = useId()
  const [added, setAdded] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [addValue, setAddValue] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')

  const names = useMemo(
    () => authorNames({ feedNames, heldNames, entries, split, added }),
    [added, entries, feedNames, heldNames, split],
  )
  // The order the list first drew in, so pointing a name never moves the others (0183). A split
  // turned on or off lists other names, so the list orders itself again.
  const orderRef = useRef<{ for: string; keys: string[] } | null>(null)
  const orderFor = split.join('|')
  if (names.length > 0 && orderRef.current?.for !== orderFor) {
    orderRef.current = { for: orderFor, keys: authorListOrder(names) }
  }
  const order = orderRef.current?.keys ?? []
  const rank = (name: AuthorName) => {
    const i = order.indexOf(name.key)
    return i === -1 ? order.length : i
  }
  const sorted = [...names].sort((a, b) => rank(a) - rank(b))
  const need = names.filter((name) => !name.entry).length
  const suggestions = names
    .filter((name) => !name.entry)
    .map((name) => ({ name, refs: suggestedRefs(name.value, identities, entries) }))
    .filter((s) => s.refs.length > 0)
  const hasJoint = split.length > 0 || feedNames.some((name) => namedParts(name.value).length > 1)

  const nameOf = (ref: string) => identityForRef(identities, ref)?.name ?? ''
  const q = query.trim().toLowerCase()
  const matches = (name: AuthorName) =>
    !q ||
    name.value.toLowerCase().includes(q) ||
    (name.entry?.refs ?? []).map(nameOf).join(' ').toLowerCase().includes(q)
  const shown = sorted.filter(matches)
  // Authors that point nowhere are always above the fold (0138).
  const room = Math.max(FOLD, need)
  const focusKey = focusName ? lookupKey(focusName) : null
  const isFocus = (name: AuthorName) => focusKey !== null && lookupKey(name.value) === focusKey
  const unfolded = new Set(showAll || q ? shown : shown.slice(0, room))
  const visible = sorted.filter((name) => unfolded.has(name) || isFocus(name))
  const focusRow = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (focusKey) focusRow.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [focusKey])

  const point = (name: AuthorName, refs: string[] | null) =>
    onChange(refs && refs.length > 0 ? upsertLookupEntry(entries, name.value, refs) : removeLookupEntry(entries, name.value))

  const addName = () => {
    const value = normalizeLookupKey(addValue)
    if (!value) return
    setAdded((prev) => [...prev, value])
    setAdding(false)
    setAddValue('')
  }

  return (
    <div className="max-w-xl">
      <div className="mt-1 flex items-baseline gap-2">
        <p className="text-[12.5px] font-bold text-ink">Authors in the feed</p>
        <p className="text-[12.5px] text-ink-3">
          {names.length === 0 ? 'None yet' : need > 0 ? `${need} need an identity` : 'Each points to an identity'}
        </p>
        {names.length > FIND_PAST ? (
          <input
            type="search"
            className="ml-auto w-40 border-0 border-b border-field bg-transparent px-0.5 py-1 text-[12.5px] focus:border-ink focus:outline-none"
            placeholder="Find an author"
            aria-label="Find an author"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        ) : null}
      </div>

      <ul className="m-0 mt-2 list-none border-t border-rule p-0">
        {visible.map((name) => (
          <li
            key={name.key}
            ref={isFocus(name) ? focusRow : undefined}
            data-flagged={isFocus(name) ? '' : undefined}
            className="grid grid-cols-[minmax(0,1fr)_18px_minmax(0,1.4fr)] items-center gap-x-2.5 border-b border-rule px-1 py-1.5 data-flagged:bg-rule"
          >
            <span className="min-w-0">
              <code
                title={name.value}
                className="inline-block max-w-full truncate rounded-[5px] border border-rule bg-wash px-[7px] py-0.5 align-middle font-mono text-[12.5px] font-medium text-ink"
              >
                {name.value}
              </code>
              <span className="block truncate pl-0.5 pt-0.5 text-[11.5px] text-ink-3">
                {name.items > 0 ? itemCount(name.items) : 'Not in the feed yet'}
                {name.from ? ` · from “${name.from}”` : ''}
              </span>
            </span>
            <span aria-hidden className="text-center text-[14px] text-line">
              →
            </span>
            <Target
              name={name}
              entries={entries}
              identities={identities}
              saved={saved}
              canCreate={!support.active}
              keeper={keeper}
              disabled={disabled}
              claimedBy={claimedBy(name.entry)}
              onPoint={(refs) => point(name, refs)}
            />
          </li>
        ))}
        {q && shown.length === 0 ? (
          <li className="border-b border-rule py-2.5 text-[12.5px] text-ink-3">No author matches “{query.trim()}”.</li>
        ) : null}
      </ul>

      {adding ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <input
            className="imprint-field min-w-56 flex-1 font-mono text-[12.5px]"
            placeholder="Author, as the feed prints it"
            aria-label="Author, as the feed prints it"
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
          <Button type="button" variant="outline" size="chip" disabled={!addValue.trim()} onClick={addName}>
            Add
          </Button>
          <button type="button" className={`text-[12.5px] ${underlineActionClass}`} onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-2.5 flex flex-wrap items-baseline gap-4">
          {!showAll && !q && shown.length > unfolded.size ? (
            <button type="button" className={`text-[12.5px] ${underlineActionClass}`} onClick={() => setShowAll(true)}>
              Show all {names.length}
            </button>
          ) : null}
          {suggestions.length > 1 ? (
            <button
              type="button"
              className={`text-[12.5px] ${underlineActionClass}`}
              disabled={disabled}
              onClick={() =>
                onChange(suggestions.reduce((acc, s) => upsertLookupEntry(acc, s.name.value, s.refs), entries))
              }
            >
              Use all {suggestions.length} suggestions
            </button>
          ) : null}
          <button
            type="button"
            className={`text-[12.5px] ${underlineActionClass}`}
            disabled={disabled}
            onClick={() => setAdding(true)}
          >
            Add an author
          </button>
        </div>
      )}

      <div className="mt-7 border-t border-rule">
        {hasJoint ? (
          <div className="flex items-start gap-3 border-b border-rule px-0.5 py-3">
            <span className="min-w-0 flex-1 text-[13px] text-ink">
              <span id={splitLabel}>
                Treat{' '}
                <code className="rounded-[5px] border border-rule bg-wash px-1.5 py-px font-mono text-[11.5px]">A and B</code>{' '}
                as two people
              </span>
              <span className="block text-[11.5px] text-ink-3">
                {split.length > 0
                  ? 'Each person points to an identity once, whoever they write with.'
                  : 'An author that names several people points to them as a whole.'}
              </span>
            </span>
            <Switch
              checked={split.length > 0}
              disabled={disabled}
              labelledBy={splitLabel}
              onCheckedChange={(on) => onSplitChange(on ? [...DEFAULT_LOOKUP_SEPARATORS] : null)}
            />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 border-b border-rule px-0.5 py-3">
          <span className="min-w-0 flex-1 text-[13px] text-ink">
            When a new author appears in the feed
            {unassigned.mode === 'as_stand_in' ? (
              <span className="block text-[11.5px] text-ink-3">{unassignedAuthorFact(unassigned, keeper?.name)}</span>
            ) : null}
          </span>
          <FallbackMenu
            unassigned={unassigned}
            identities={identities}
            claims={claims}
            disabled={disabled}
            onChange={onUnassignedChange}
          />
        </div>
      </div>
    </div>
  )
}

export default AuthorsSection
