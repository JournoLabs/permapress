import { lookupKey, normalizeLookupKey, splitLookupValue, type LookupSeparator } from '@seedprotocol/mapping'
import {
  lookupEntryFor,
  namedParts,
  suggestIdentityFor,
  suggestJointFor,
  type FeedAuthorName,
  type LookupEntry,
} from '~/helpers/feedMapLookup'

/** One name on the authors list (0294). */
export type AuthorName = {
  key: string
  value: string
  /** Items in the loaded feed that carry it. 0 for a name added by hand or only held. */
  items: number
  /** Runs held for it (0184). */
  held: number
  entry?: LookupEntry
  /** With split on, a part of this name, which has no entry of its own (0245). */
  from?: string
}

/**
 * Every name the authors list shows (0294). With split on, a string with no entry of its own is
 * listed as its parts, each a name of its own, instead of as itself.
 */
export function authorNames({
  feedNames,
  heldNames,
  entries,
  split,
  added = [],
}: {
  feedNames: FeedAuthorName[]
  heldNames: ReadonlyMap<string, { value: string; items: number }>
  entries: LookupEntry[]
  split: LookupSeparator[]
  added?: string[]
}): AuthorName[] {
  const byKey = new Map<string, AuthorName>()
  const put = (value: string, items: number, from?: string) => {
    const key = lookupKey(value)
    if (!key) return
    const seen = byKey.get(key)
    if (seen) {
      seen.items = Math.max(seen.items, items)
      return
    }
    byKey.set(key, { key, value: normalizeLookupKey(value), items, held: 0, from })
  }
  const partsOf = (value: string) => {
    if (split.length === 0 || lookupEntryFor(entries, value)) return []
    const parts = splitLookupValue(value, split)
    return parts.length > 1 ? parts : []
  }
  for (const name of feedNames) {
    const parts = partsOf(name.value)
    if (parts.length === 0) put(name.value, name.items)
    for (const part of parts) put(part, name.items, name.value)
  }
  for (const held of heldNames.values()) put(held.value, 0)
  for (const entry of entries) put(entry.value, 0)
  for (const value of added) put(value, 0)
  for (const name of byKey.values()) {
    name.entry = lookupEntryFor(entries, name.value)
    name.held = heldNames.get(name.key)?.items ?? 0
  }
  return [...byKey.values()]
}

/**
 * *Needs a decision* (held first, then feed order) and *Decided* (0294). `order` is the list's
 * order when it first drew, so deciding a name never moves the others (0183).
 */
export function groupAuthorNames(
  names: AuthorName[],
  order: readonly string[] = [],
): { undecided: AuthorName[]; decided: AuthorName[] } {
  const ranked = [...names].sort((a, b) => {
    const ia = order.indexOf(a.key)
    const ib = order.indexOf(b.key)
    if (ia === -1 && ib === -1) return 0
    if (ia === -1) return 1
    if (ib === -1) return -1
    return ia - ib
  })
  const undecided = ranked.filter((name) => !name.entry)
  return {
    undecided: [...undecided.filter((name) => name.held > 0), ...undecided.filter((name) => name.held === 0)],
    decided: ranked.filter((name) => name.entry),
  }
}

/** Who one person of an author is (0294). `new` is a draft made when it is picked. */
export type PersonChoice =
  | { kind: 'identity'; ref: string; suggested: boolean }
  | { kind: 'new' }
  | { kind: 'none' }

export type PersonRow = {
  /** The part of the name this person came from, or the whole name. Empty for a row added by hand. */
  part: string
  choice: PersonChoice
}

/**
 * The people an author's menu starts with (0294): those its entry names, in order; otherwise one
 * per part, each starting on its suggestion when there is one. Nothing is written until Done.
 */
export function startingPeople<T extends { ref: string; name: string }>(
  value: string,
  identities: T[],
  entries: LookupEntry[],
): PersonRow[] {
  const entry = lookupEntryFor(entries, value)
  if (entry) {
    const parts = namedParts(value)
    return entry.refs.map((ref, i) => ({
      part: parts.length === entry.refs.length ? parts[i]! : identities.find((id) => id.ref === ref)?.name ?? '',
      choice: { kind: 'identity', ref, suggested: false },
    }))
  }
  const joint = suggestJointFor(value, identities, entries)
  if (joint) {
    return joint.parts.map(({ part, identity }) => ({
      part,
      choice: identity ? { kind: 'identity', ref: identity.ref, suggested: true } : { kind: 'none' },
    }))
  }
  const parts = namedParts(value)
  if (parts.length > 1) return parts.map((part) => ({ part, choice: { kind: 'none' } }))
  const suggestion = suggestIdentityFor(value, identities)
  return [
    {
      part: value,
      choice: suggestion ? { kind: 'identity', ref: suggestion.ref, suggested: true } : { kind: 'none' },
    },
  ]
}

/**
 * The identities a row offers under **Use** (0294): its starting people when every one is a
 * suggestion, else none. A name with an entry offers nothing; it already points somewhere.
 */
export function suggestedRefs<T extends { ref: string; name: string }>(
  value: string,
  identities: T[],
  entries: LookupEntry[],
): string[] {
  if (lookupEntryFor(entries, value)) return []
  const rows = startingPeople(value, identities, entries)
  const refs = rows.flatMap((row) => (row.choice.kind === 'identity' && row.choice.suggested ? [row.choice.ref] : []))
  return refs.length === rows.length ? refs.filter((ref, i) => refs.indexOf(ref) === i) : []
}

/**
 * The list's order when it first draws (0294): names that point nowhere, held first, then the
 * rest. Kept while the list is open, so pointing a name never moves the others (0183).
 */
export function authorListOrder(names: AuthorName[]): string[] {
  const { undecided, decided } = groupAuthorNames(names, names.map((name) => name.key))
  return [...undecided, ...decided].map((name) => name.key)
}
