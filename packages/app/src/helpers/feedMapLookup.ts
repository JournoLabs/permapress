import {
  DEFAULT_LOOKUP_SEPARATORS,
  lookupKey,
  normalizeLookupKey,
  splitLookupValue,
  type FieldMapping,
  type LookupEntry,
  type LookupSeparator,
  type SourceNode,
} from '@seedprotocol/mapping'

/**
 * One name and the identities it credits, in byline order (0244), as the app and permapress-api
 * store it: mapping's `{ value, refs }`.
 */
export type { LookupEntry }

/** Trimmed refs, without empties or repeats, in order. */
function cleanRefs(refs: readonly unknown[]): string[] {
  const out: string[] = []
  for (const ref of refs) {
    const id = typeof ref === 'string' ? ref.trim() : ''
    if (id && !out.includes(id)) out.push(id)
  }
  return out
}

/** A stored `{ value, refs }`, or an older `{ value, ref }` as one ref. */
function readLookupEntry(raw: unknown): LookupEntry | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const row = raw as Record<string, unknown>
  const refs = cleanRefs(Array.isArray(row.refs) ? row.refs : [row.ref])
  if (typeof row.value !== 'string' || refs.length === 0) return undefined
  return { value: row.value, refs }
}

export function lookupEntriesOf(mapping: FieldMapping | undefined): LookupEntry[] {
  const raw: unknown = mapping?.lookup?.entries
  if (!Array.isArray(raw)) return []
  return raw.flatMap((e) => readLookupEntry(e) ?? [])
}

export function lookupEntryFor(entries: LookupEntry[], value: string): LookupEntry | undefined {
  const key = lookupKey(value)
  if (!key) return undefined
  return entries.find((e) => lookupKey(e.value) === key && e.refs.length > 0)
}

/** Set the identities a name credits, in byline order. No refs clears the name. */
export function upsertLookupEntry(
  entries: LookupEntry[],
  value: string,
  refs: readonly string[],
): LookupEntry[] {
  const stored = normalizeLookupKey(value)
  if (!stored) return entries
  const key = lookupKey(stored)
  const next = entries.filter((e) => lookupKey(e.value) !== key)
  const clean = cleanRefs(refs)
  if (clean.length > 0) next.push({ value: stored, refs: clean })
  return next
}

export function removeLookupEntry(entries: LookupEntry[], value: string): LookupEntry[] {
  const key = lookupKey(value)
  return entries.filter((e) => lookupKey(e.value) !== key)
}

export type FeedAuthorName = {
  /** As the feed prints it (first spelling seen), or as the author typed it. */
  value: string
  /** Items in the loaded feed that carry this name. 0 for a name added by hand. */
  items: number
  /** Index of the newest item carrying it (feeds list newest first). */
  newestIndex: number
}

/**
 * Every distinct author string across the items the feed holds, not just the sample's (0183).
 * Feed order: the name on the newest item first.
 */
export function feedAuthorNames(
  feedItems: SourceNode[][],
  authorsSourceId: string | undefined,
): FeedAuthorName[] {
  if (!authorsSourceId) return []
  const byKey = new Map<string, FeedAuthorName>()
  feedItems.forEach((item, index) => {
    // The value only: sampleValueFromSource falls back to the label, so an item with no
    // author would read as an author called "creator".
    const source = item.find((node) => node.id === authorsSourceId)
    const value = normalizeLookupKey(String(source?.value ?? ''))
    if (!value) return
    const key = lookupKey(value)
    const seen = byKey.get(key)
    if (seen) {
      seen.items += 1
      return
    }
    byKey.set(key, { value, items: 1, newestIndex: index })
  })
  return [...byKey.values()]
}

function fold(raw: string): string {
  return lookupKey(raw.normalize('NFD').replace(/\p{Diacritic}/gu, ''))
}

/**
 * An identity this name looks like (0183): the same name ignoring case and accents, or an initial
 * and the same surname ("J. Okafor" → "Jide Okafor"). Only one; ambiguous is no suggestion.
 * A suggestion is never an assignment.
 */
export function suggestIdentityFor<T extends { name: string }>(
  value: string,
  identities: T[],
): T | undefined {
  const name = fold(value)
  if (!name) return undefined
  const exact = identities.filter((identity) => fold(identity.name) === name)
  if (exact.length === 1) return exact[0]
  if (exact.length > 1) return undefined
  const parts = name.split(' ')
  const surname = parts[parts.length - 1]
  const first = parts[0]?.replace(/\.$/, '') ?? ''
  if (parts.length < 2 || first.length !== 1 || !surname) return undefined
  const initialed = identities.filter((identity) => {
    const other = fold(identity.name).split(' ')
    return other.length >= 2 && other[other.length - 1] === surname && other[0]?.[0] === first
  })
  return initialed.length === 1 ? initialed[0] : undefined
}

/** After first seal, rewrite matching refs from seedLocalId to seedUid. */
export function swapLookupRefs(
  mappings: FieldMapping[],
  swaps: ReadonlyMap<string, string>,
): FieldMapping[] {
  if (swaps.size === 0) return mappings
  let changed = false
  const next = mappings.map((mapping) => {
    const entries = lookupEntriesOf(mapping)
    if (entries.length === 0) return mapping
    let rowChanged = false
    const swapped = entries.map((entry) => {
      const refs = entry.refs.map((ref) => swaps.get(ref) ?? ref)
      if (refs.every((ref, i) => ref === entry.refs[i])) return entry
      rowChanged = true
      return { ...entry, refs }
    })
    if (!rowChanged) return mapping
    changed = true
    return { ...mapping, lookup: { ...mapping.lookup, entries: swapped } }
  })
  return changed ? next : mappings
}

export function parseLookupBlock(raw: unknown): { entries: LookupEntry[] } | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const entries = (raw as { entries?: unknown }).entries
  if (!Array.isArray(entries)) return undefined
  const out: LookupEntry[] = []
  for (const item of entries) {
    const row = readLookupEntry(item)
    if (!row) continue
    const value = row.value.trim()
    if (!value) continue
    out.push({ value, refs: row.refs })
  }
  return { entries: out }
}

const SEPARATORS: readonly LookupSeparator[] = ['and', '&', ',']

/** A lookup edge's `split`, read as the separators it uses; empty when it looks up whole values. */
export function parseLookupSplit(raw: unknown): LookupSeparator[] {
  const list = raw && typeof raw === 'object' ? (raw as { separators?: unknown }).separators : null
  if (!Array.isArray(list)) return []
  return SEPARATORS.filter((sep) => list.includes(sep))
}

/** *Mira Chen*, *Mira Chen and Tomás Reyes*, *A, B and C*: how a list of names prints (0244). */
export function bylineOf(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * The parts a name reads as when it names several people, for suggestions only (0244): split on
 * ` and ` and `&`, whatever the edge's own split says. One part when it doesn't.
 */
export function namedParts(value: string): string[] {
  return splitLookupValue(value, DEFAULT_LOOKUP_SEPARATORS)
}

export type JointSuggestion<T> = {
  /** `owned`: every part looks like one of your identities. `sameAs`: another name already
   * credits the same people. `mixed`: some parts are people you don't have an identity for. */
  kind: 'owned' | 'sameAs' | 'mixed'
  /** Each part in the name's order, with the identity it looks like, if any. */
  parts: { part: string; identity?: T }[]
  /** For `sameAs`: the other name, and its refs reordered to this name's order. */
  sameAs?: { value: string; refs: string[] }
}

/**
 * What a name that reads as several people looks like (0244). Never an assignment: the row offers
 * it and the author clicks. A part looks like an identity by 0183's rule, or by a one-person entry
 * for that part.
 */
export function suggestJointFor<T extends { ref: string; name: string }>(
  value: string,
  identities: T[],
  entries: LookupEntry[],
): JointSuggestion<T> | undefined {
  const parts = namedParts(value)
  if (parts.length < 2) return undefined
  const byRef = (ref: string | undefined) => identities.find((identity) => identity.ref === ref)
  const keys = parts.map(lookupKey)
  if (new Set(keys).size !== keys.length) return undefined
  for (const entry of entries) {
    if (lookupKey(entry.value) === lookupKey(value)) continue
    const other = namedParts(entry.value).map(lookupKey)
    if (other.length !== keys.length || entry.refs.length !== other.length) continue
    if (!keys.every((key) => other.includes(key))) continue
    const refs = keys.map((key) => entry.refs[other.indexOf(key)]!)
    return {
      kind: 'sameAs',
      parts: parts.map((part, i) => ({ part, identity: byRef(refs[i]) })),
      sameAs: { value: entry.value, refs },
    }
  }
  const matched = parts.map((part) => {
    const single = lookupEntryFor(entries, part)
    const fromEntry = single?.refs.length === 1 ? byRef(single.refs[0]) : undefined
    return { part, identity: fromEntry ?? suggestIdentityFor(part, identities) }
  })
  const found = matched.filter((row) => row.identity)
  if (found.length === 0) return undefined
  if (new Set(found.map((row) => row.identity!.ref)).size !== found.length) return undefined
  return { kind: found.length === parts.length ? 'owned' : 'mixed', parts: matched }
}
