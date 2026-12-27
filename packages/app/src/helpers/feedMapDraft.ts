/**
 * Pre-Save draft chrome for a feed map (publication picker + feed URL + pairs).
 * One localStorage row per draft. Saved pipelines live on Django.
 */

import { lookupKey, type FieldMapping } from '@seedprotocol/mapping'
import {
  HOLD_UNASSIGNED,
  parseUnassignedAuthor,
  sameUnassignedAuthor,
  swapUnassignedRef,
  type UnassignedAuthor,
} from '~/helpers/unassignedAuthor'
import {
  lookupEntriesOf,
  parseLookupBlock,
  parseLookupSplit,
  swapLookupRefs,
} from '~/helpers/feedMapLookup'
import { parseAssemble, parseDerive } from '~/helpers/feedMapDeriveAssemble'
import { isWhenActive, parsePublishWhen, type PublishWhen } from '~/helpers/feedMapWhen'

export type FeedMapDraft = {
  draftId: string
  pipelineId?: number
  publicationSeedUid?: string
  publicationLocalId?: string
  feedUrl?: string
  mappings?: FieldMapping[]
  publishWhen?: PublishWhen
  unassignedAuthor?: UnassignedAuthor
}

const KEY_PREFIX = 'permapress_feed_map_draft:'

function draftPrefix(walletLower: string): string {
  return `${KEY_PREFIX}${walletLower}:`
}

export function feedMapDraftKey(walletLower: string, draftId: string): string {
  return `${draftPrefix(walletLower)}${draftId}`
}

export function createFeedMapDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `draft_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

const RESOLVE_JOBS = new Set(['extract', 'file', 'lookup', 'derive', 'assemble'])

export function parseMappings(raw: unknown): FieldMapping[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: FieldMapping[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.propertyName !== 'string') continue
    const sourceId = typeof row.sourceId === 'string' ? row.sourceId : ''
    const resolve =
      typeof row.resolve === 'string' && RESOLVE_JOBS.has(row.resolve)
        ? (row.resolve as FieldMapping['resolve'])
        : undefined
    const derive = parseDerive(row.derive)
    const assemble = parseAssemble(row.assemble)
    if (!sourceId && resolve !== 'derive' && !derive) continue
    const mapping: FieldMapping = {
      propertyName: row.propertyName,
    }
    if (sourceId) mapping.sourceId = sourceId
    if (resolve) mapping.resolve = resolve
    if (derive) mapping.derive = derive
    if (assemble) mapping.assemble = assemble
    const lookup = parseLookupBlock(row.lookup)
    if (lookup) {
      mapping.lookup = { entries: lookup.entries }
      if (!mapping.resolve) mapping.resolve = 'lookup'
    }
    const split = parseLookupSplit(row.split)
    if (split.length > 0 && mapping.resolve === 'lookup') mapping.split = { separators: split }
    out.push(mapping)
  }
  return out.length > 0 ? out : undefined
}

export function feedMapDraftHasWork(draft: FeedMapDraft | null | undefined): boolean {
  if (!draft) return false
  return Boolean(
    draft.publicationSeedUid ||
      draft.publicationLocalId ||
      draft.feedUrl?.trim() ||
      (draft.mappings && draft.mappings.length > 0) ||
      isWhenActive(draft.publishWhen),
  )
}

function parseStoredDraft(raw: string | null, fallbackId = ''): FeedMapDraft | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as FeedMapDraft
    if (!parsed || typeof parsed !== 'object') return null
    const draftId =
      typeof parsed.draftId === 'string' && parsed.draftId
        ? parsed.draftId
        : fallbackId
    if (!draftId) return null
    return {
      draftId,
      pipelineId:
        typeof parsed.pipelineId === 'number' && parsed.pipelineId > 0
          ? parsed.pipelineId
          : undefined,
      publicationSeedUid:
        typeof parsed.publicationSeedUid === 'string'
          ? parsed.publicationSeedUid
          : undefined,
      publicationLocalId:
        typeof parsed.publicationLocalId === 'string'
          ? parsed.publicationLocalId
          : undefined,
      feedUrl: typeof parsed.feedUrl === 'string' ? parsed.feedUrl : undefined,
      mappings: parseMappings(parsed.mappings),
      publishWhen: isWhenActive(parsed.publishWhen)
        ? parsePublishWhen(parsed.publishWhen)
        : undefined,
      unassignedAuthor: parsed.unassignedAuthor
        ? parseUnassignedAuthor({
            unassignedAuthor: parsed.unassignedAuthor.mode,
            unassignedAuthorRef: parsed.unassignedAuthor.ref,
            unassignedAuthorName: parsed.unassignedAuthor.name,
          })
        : undefined,
    }
  } catch {
    return null
  }
}

function storage(): Storage | null {
  if (typeof localStorage === 'undefined') return null
  return localStorage
}

export function readFeedMapDraft(
  walletLower: string,
  draftId: string,
): FeedMapDraft | null {
  const store = storage()
  if (!store || !walletLower || !draftId) return null
  return parseStoredDraft(store.getItem(feedMapDraftKey(walletLower, draftId)), draftId)
}

/** A field left out (undefined) keeps the stored value; null or '' clears it. */
export type FeedMapDraftWrite = Omit<
  FeedMapDraft,
  'draftId' | 'publicationSeedUid' | 'publicationLocalId' | 'feedUrl'
> & {
  draftId?: string
  publicationSeedUid?: string | null
  publicationLocalId?: string | null
  feedUrl?: string | null
}

function keepOrClear(next: string | null | undefined, prev: string | undefined): string | undefined {
  return next === undefined ? prev : next || undefined
}

export function writeFeedMapDraft(
  walletLower: string,
  draftId: string,
  draft: FeedMapDraftWrite,
): void {
  const store = storage()
  if (!store || !walletLower || !draftId) return
  const prev = parseStoredDraft(store.getItem(feedMapDraftKey(walletLower, draftId)), draftId)
  const merged: FeedMapDraft = {
    draftId,
    pipelineId: draft.pipelineId ?? prev?.pipelineId,
    publicationSeedUid: keepOrClear(draft.publicationSeedUid, prev?.publicationSeedUid),
    publicationLocalId: keepOrClear(draft.publicationLocalId, prev?.publicationLocalId),
    feedUrl: keepOrClear(draft.feedUrl, prev?.feedUrl),
    mappings: draft.mappings !== undefined ? draft.mappings : prev?.mappings,
    publishWhen:
      draft.publishWhen !== undefined ? draft.publishWhen : prev?.publishWhen,
    unassignedAuthor:
      draft.unassignedAuthor !== undefined ? draft.unassignedAuthor : prev?.unassignedAuthor,
  }
  try {
    store.setItem(feedMapDraftKey(walletLower, draftId), JSON.stringify(merged))
  } catch {
    /* ignore quota / private mode */
  }
}

export function clearFeedMapDraft(walletLower: string, draftId: string): void {
  const store = storage()
  if (!store || !walletLower || !draftId) return
  try {
    store.removeItem(feedMapDraftKey(walletLower, draftId))
  } catch {
    /* ignore */
  }
}

/** A deleted pipeline's drafts, or `listedFeedMapDrafts` would list them again (0158). */
export function clearFeedMapDraftsForPipeline(walletLower: string, pipelineId: number): void {
  for (const draft of listFeedMapDrafts(walletLower)) {
    if (draft.pipelineId === pipelineId) clearFeedMapDraft(walletLower, draft.draftId)
  }
}

export function listFeedMapDrafts(walletLower: string): FeedMapDraft[] {
  const store = storage()
  if (!store || !walletLower) return []
  const prefix = draftPrefix(walletLower)
  const out: FeedMapDraft[] = []
  const seen = new Set<string>()
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i)
    if (!key?.startsWith(prefix)) continue
    const idFromKey = key.slice(prefix.length)
    const draft = parseStoredDraft(store.getItem(key), idFromKey)
    if (!draft || !feedMapDraftHasWork(draft)) continue
    if (seen.has(draft.draftId)) continue
    seen.add(draft.draftId)
    out.push(draft)
  }
  return out
}

/** What Save last stored on the server, in the page's terms. */
/**
 * The drafts the Auto-publish list shows: those with work in them that no listed pipeline has
 * saved. They live in this browser, so a failed pipelines read still lists them (G17-04).
 */
export function listedFeedMapDrafts(
  drafts: FeedMapDraft[],
  pipelines: { id: number }[] | null,
): FeedMapDraft[] {
  return drafts.filter(
    (draft) =>
      feedMapDraftHasWork(draft) &&
      !(draft.pipelineId && pipelines?.some((p) => p.id === draft.pipelineId)),
  )
}

export type FeedMapSavedConfig = {
  feedUrl: string
  publicationSeedUid: string
  mappings: FieldMapping[]
  publishWhen: PublishWhen
  unassignedAuthor?: UnassignedAuthor
}

export type FeedMapChangedPart =
  | 'the feed'
  | 'the publication'
  | 'the map'
  | 'When'
  | 'the choice for unassigned names'

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') {
    const row = value as Record<string, unknown>
    return `{${Object.keys(row)
      .filter((key) => row[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(row[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

/**
 * Mappings as the server stores them (services.normalize_mapping_entry), order-free. The authors
 * entries are left out: assigning a name is not a map edit, and is written at once (0185).
 */
function mappingsKey(mappings: FieldMapping[]): string {
  return (parseMappings(mappings) ?? [])
    .map((mapping) => {
      const row: FieldMapping = { ...mapping }
      if (row.propertyName === 'authors') delete row.lookup
      if (row.resolve === 'derive' && !row.sourceId && !row.derive) {
        row.derive = { from: 'title', fallback: true }
      }
      if (row.resolve === 'assemble' && !row.assemble) row.assemble = { blocks: ['body'] }
      return stableJson(row)
    })
    .sort()
    .join('\n')
}

function whenKey(when: PublishWhen): string {
  const parsed = parsePublishWhen(when)
  return stableJson({
    join: parsed.join,
    conditions: parsed.conditions.map((c) => ({ ...c, value: c.value?.trim() })),
  })
}

/** The authors edge's entries by name; the order of an entry's refs is the byline's (0244). */
function authorEntriesKey(mappings: FieldMapping[]): string {
  const authors = mappings.find((mapping) => mapping.propertyName === 'authors')
  return lookupEntriesOf(authors)
    .map((entry) => stableJson([lookupKey(entry.value), entry.refs]))
    .sort()
    .join('\n')
}

/**
 * Every setting a feed test reads, as one string. Unlike `unsavedFeedMapParts` it has the authors
 * entries. `uidSwaps` reads an identity's local id as the uid it was published as.
 */
export function feedTestSettingsKey(
  config: FeedMapSavedConfig,
  uidSwaps: ReadonlyMap<string, string> = new Map(),
): string {
  const mappings = swapLookupRefs(config.mappings, uidSwaps)
  const unassigned = swapUnassignedRef(config.unassignedAuthor ?? HOLD_UNASSIGNED, uidSwaps)
  return stableJson([
    config.feedUrl.trim(),
    config.publicationSeedUid,
    mappingsKey(mappings),
    authorEntriesKey(mappings),
    whenKey(config.publishWhen),
    unassigned.mode,
    unassigned.mode === 'as_identity' ? (unassigned.ref ?? '') : '',
  ])
}

/**
 * Which parts of the page differ from the last Save. Run test and Turn on read
 * the saved pipeline, so they wait until this is empty (0150).
 */
export function unsavedFeedMapParts(
  current: FeedMapSavedConfig,
  saved: FeedMapSavedConfig,
): FeedMapChangedPart[] {
  const parts: FeedMapChangedPart[] = []
  if (current.feedUrl.trim() !== saved.feedUrl.trim()) parts.push('the feed')
  if (current.publicationSeedUid !== saved.publicationSeedUid) parts.push('the publication')
  if (mappingsKey(current.mappings) !== mappingsKey(saved.mappings)) parts.push('the map')
  if (whenKey(current.publishWhen) !== whenKey(saved.publishWhen)) parts.push('When')
  if (
    !sameUnassignedAuthor(
      current.unassignedAuthor ?? HOLD_UNASSIGNED,
      saved.unassignedAuthor ?? HOLD_UNASSIGNED,
    )
  ) {
    parts.push('the choice for unassigned names')
  }
  return parts
}

/**
 * The sentence beside disabled Save / Run test / Turn on, or null when nothing is
 * disabled for a reason worth saying (0150, 0153).
 */
export function saveFirstFact(
  parts: FeedMapChangedPart[] | null,
  opts: { enabled?: boolean } = {},
): string | null {
  if (parts === null) return 'Save first. Run test and Turn on use the saved map.'
  if (parts.length === 0) {
    return opts.enabled
      ? 'Running the saved map. To change it, edit and Save: saving pauses Auto-publish until you Run test and Turn on again.'
      : null
  }
  const named =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
  const verb = parts.length === 1 ? 'has' : 'have'
  const then = opts.enabled
    ? 'Saving pauses Auto-publish until you Run test and Turn on again.'
    : 'Run test and Turn on use the saved map.'
  return `Save first: ${named} ${verb} changed since the last save. ${then}`
}
