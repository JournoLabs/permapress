import type { FieldMapping, MappingDocument } from '@seedprotocol/mapping'
import type { PublishWhen } from '~/helpers/feedMapWhen'
import { lookupEntriesOf, swapLookupRefs } from '~/helpers/feedMapLookup'
import { recordName } from '~/helpers/recordName'
import type { UnassignedAuthor } from '~/helpers/unassignedAuthor'
import { UNNAMED } from '@permapress/imprint'

export type FeedMapRecordKind = 'publication' | 'identity'
export type FeedMapPersistIntent = 'save' | 'turnOn'

export type FeedMapPublishRecord = {
  kind: FeedMapRecordKind
  name: string
  seedLocalId: string
  seedUid?: string
  /** A stand-in (0246): the confirm says what it is before it is public. */
  standIn?: boolean
}

/** The row a publish record names, from the publications or identities by its kind. */
export function rowForRecord<T extends { seedLocalId?: string }>(
  record: FeedMapPublishRecord,
  rows: { publications: T[]; identities: T[] },
): T | undefined {
  const list = record.kind === 'publication' ? rows.publications : rows.identities
  return list.find((row) => row.seedLocalId === record.seedLocalId)
}

export type FeedMapNamedSeed = {
  name?: string
  displayName?: string
  seedLocalId?: string
  seedUid?: string
  keptFor?: unknown
}

export type FeedMapPublishProgress = {
  index: number
  total: number
  record: FeedMapPublishRecord
}

export type FeedMapConfirmCopy = {
  needsConfirm: boolean
  title: string
  body: string[]
  confirmLabel: string
  records: FeedMapPublishRecord[]
}

/** The run the confirm shows after its press, then its result (0242). */
export type FeedMapConfirmRun = {
  state: 'running' | 'done' | 'failed'
  /** The record publishing, or the one that failed. */
  progress: FeedMapPublishProgress | null
  /** Records published by this run, earlier tries included, by seedLocalId. */
  published: string[]
  /** The write after the records: Saving the assignment, Saving the feed, Turning on. */
  closingStep: string
  closing: boolean
  /** The title when the closing write fails. */
  closingFailure: string
  /** 0077's step index the run failed on; past the last when the closing write failed. */
  failedStep?: number
  error?: string
  doneNote?: string
  /** Hide closed the dialog; the run goes on in the commit row's chip. */
  hidden: boolean
  /** What a parked run needs from the author. */
  waitingOn?: string
}

export function listUnsealedRecords(input: {
  publication?: FeedMapNamedSeed | null
  identities?: FeedMapNamedSeed[]
}): FeedMapPublishRecord[] {
  const out: FeedMapPublishRecord[] = []
  const publication = input.publication
  if (publication?.seedLocalId && !publication.seedUid) {
    out.push({
      kind: 'publication',
      name: recordName(publication, UNNAMED.Publication),
      seedLocalId: publication.seedLocalId,
    })
  }
  for (const identity of input.identities ?? []) {
    if (!identity.seedLocalId || identity.seedUid) continue
    if (out.some((row) => row.seedLocalId === identity.seedLocalId)) continue
    out.push({
      kind: 'identity',
      name: recordName(identity, UNNAMED.Identity),
      seedLocalId: identity.seedLocalId,
      ...(identity.keptFor ? { standIn: true } : {}),
    })
  }
  return out
}

/** Identities the authors map binds, including drafts that only exist as lookup refs. */
export function identitiesFromLookup(
  mappings: FieldMapping[],
  identities: FeedMapNamedSeed[],
): FeedMapNamedSeed[] {
  const found: FeedMapNamedSeed[] = []
  const seen = new Set<string>()
  for (const mapping of mappings) {
    if (mapping.propertyName !== 'authors') continue
    for (const entry of lookupEntriesOf(mapping)) {
      for (const ref of entry.refs) {
        if (seen.has(ref)) continue
        seen.add(ref)
        const row = identities.find(
          (identity) => identity.seedUid === ref || identity.seedLocalId === ref,
        )
        if (row) {
          found.push(row)
          continue
        }
        // A draft made elsewhere. A one-person name is its name; a joint name isn't anyone's.
        found.push({
          name: (entry.refs.length === 1 && entry.value.trim()) || UNNAMED.Identity,
          seedLocalId: ref,
        })
      }
    }
  }
  return found
}

/** Unassigned names don't block Save or Turn on under any choice (0184). */
export function canShowPersistActions(input: {
  publicationNamed: boolean
  hasMappings: boolean
}): boolean {
  return input.publicationNamed && input.hasMappings
}

/** What a stand-in is, before it is public (0246). Null when the confirm lists none. */
export function standInSentence(records: FeedMapPublishRecord[], publicationName: string): string | null {
  const names = records.filter((record) => record.standIn).map((record) => record.name)
  if (names.length === 0) return null
  const who = names.length === 1 ? names[0] : 'each of them'
  const what = names.length === 1 ? 'A kept byline: an identity' : 'Kept bylines: identities'
  const [is, its, shows] = names.length === 1 ? ['It’s', 'it’s', 'it'] : ['They’re', 'they’re', 'one']
  return `${what} ${publicationName} keeps for ${who}. ${is} public the moment ${its} published, and every page that shows ${shows} says ${publicationName} keeps it.`
}

export function confirmCopy(input: {
  records: FeedMapPublishRecord[]
  intent: FeedMapPersistIntent
  publicationName?: string
  /** unassignedNamesFact, repeated after the list (0184). */
  unassignedFact?: string | null
}): FeedMapConfirmCopy {
  const records = input.records.filter((record) => record.seedLocalId && !record.seedUid)
  if (records.length === 0) {
    return {
      needsConfirm: false,
      title: '',
      body: [],
      confirmLabel: input.intent === 'turnOn' ? 'Turn on' : 'Save',
      records: [],
    }
  }

  const andTurnOn = input.intent === 'turnOn' ? ' and turn on' : ''
  const title =
    records.length === 1
      ? `Publish ${records[0]!.name}${andTurnOn}`
      : `Publish ${records.length} records${andTurnOn}`

  const publicationName =
    input.publicationName?.trim() ||
    records.find((record) => record.kind === 'publication')?.name ||
    'this publication'
  const identities = records.filter((record) => record.kind === 'identity')
  const identityName = identities.length === 1 ? identities[0]!.name : undefined

  const body =
    input.intent === 'turnOn'
      ? [
          'A name is enough — you can add a mark or a portrait later.',
          'New items will be published automatically. Existing feed items will not.',
          'These records stay on the network. You can pause the feed.',
        ]
      : [
          identityName
            ? `The feed stays paused. Turn on when you want new items published to ${publicationName} as ${identityName}.`
            : identities.length > 1
              ? `These identities are public the moment they’re published. The feed stays paused: Run test, then Turn on.`
              : 'The feed stays paused.',
        ]
  const standIn = standInSentence(records, publicationName)
  if (standIn) body.push(standIn)
  if (input.unassignedFact) body.push(input.unassignedFact)

  return {
    needsConfirm: true,
    title,
    body,
    confirmLabel: input.intent === 'turnOn' ? 'Publish and turn on' : 'Publish and save',
    records,
  }
}

export function mappingsForPipeline(
  mappings: FieldMapping[],
  uidSwaps: ReadonlyMap<string, string>,
): MappingDocument {
  return {
    version: 1,
    sourceKind: 'rss',
    mappings: swapLookupRefs(mappings, uidSwaps),
  }
}

/** `P` is what the pipeline write returns: the saved pipeline, which the page shows as is. */
export type FeedMapFirstPublishInput<P = unknown> = {
  intent: FeedMapPersistIntent
  records: FeedMapPublishRecord[]
  mappings: FieldMapping[]
  publicationSeedUid?: string
  publicationNamed: boolean
  /** The 0184 choice; its identity's local ref is swapped for the uid after publish. */
  unassignedAuthor?: UnassignedAuthor
  /** `publicationSeedUid` is the title's, once it has one: its record is published first. */
  publishOne: (record: FeedMapPublishRecord, publicationSeedUid: string) => Promise<{ seedUid: string }>
  upsertPipeline: (input: {
    publicationSeedUid: string
    mappingDocument: MappingDocument
    publishWhen?: PublishWhen
    unassignedAuthor?: UnassignedAuthor
    enabled: boolean
  }) => Promise<P>
  publishWhen?: PublishWhen
  enroll?: () => Promise<void>
}

export type FeedMapFirstPublishResult<P = unknown> = {
  publicationSeedUid: string
  pipelineId?: number
  /** What upsertPipeline returned. */
  saved: P
  /** The 0184 choice as written, its identity's local ref swapped for the uid. */
  unassignedAuthor?: UnassignedAuthor
  mappingDocument: MappingDocument
  enabled: boolean
  published: FeedMapPublishRecord[]
}

export async function runFeedMapFirstPublish<P = unknown>(
  input: FeedMapFirstPublishInput<P>,
): Promise<FeedMapFirstPublishResult<P>> {
  if (
    !canShowPersistActions({
      publicationNamed: input.publicationNamed,
      hasMappings: input.mappings.length > 0,
    })
  ) {
    throw new Error('Map is not ready to save.')
  }

  const unsealed = input.records.filter((record) => record.seedLocalId && !record.seedUid)
  const uidSwaps = new Map<string, string>()
  const published: FeedMapPublishRecord[] = []
  let publicationSeedUid = input.publicationSeedUid?.trim() || ''
  // A record an earlier try published arrives with its uid (Try again, 0242).
  for (const record of input.records) {
    if (!record.seedLocalId || !record.seedUid) continue
    uidSwaps.set(record.seedLocalId, record.seedUid)
    if (record.kind === 'publication' && !publicationSeedUid) publicationSeedUid = record.seedUid
  }

  for (const record of unsealed) {
    const { seedUid } = await input.publishOne(record, publicationSeedUid)
    const uid = seedUid.trim()
    if (!uid) {
      throw new Error(`Publish did not return a uid for ${record.name}.`)
    }
    uidSwaps.set(record.seedLocalId, uid)
    published.push({ ...record, seedUid: uid })
    if (record.kind === 'publication') publicationSeedUid = uid
  }

  if (!publicationSeedUid) {
    throw new Error('Publication must be published to save this feed.')
  }

  const mappingDocument = mappingsForPipeline(input.mappings, uidSwaps)
  const enabled = input.intent === 'turnOn'
  if (enabled) await input.enroll?.()

  const unassignedAuthor =
    input.unassignedAuthor?.mode === 'as_identity' && input.unassignedAuthor.ref
      ? {
          ...input.unassignedAuthor,
          ref: uidSwaps.get(input.unassignedAuthor.ref) ?? input.unassignedAuthor.ref,
        }
      : input.unassignedAuthor
  const saved = await input.upsertPipeline({
    publicationSeedUid,
    mappingDocument,
    publishWhen: input.publishWhen,
    unassignedAuthor,
    enabled,
  })
  const pipelineId =
    saved &&
    typeof saved === 'object' &&
    'id' in saved &&
    typeof (saved as { id: unknown }).id === 'number'
      ? (saved as { id: number }).id
      : undefined

  return {
    publicationSeedUid,
    pipelineId,
    saved,
    unassignedAuthor,
    mappingDocument,
    enabled,
    published,
  }
}

export function recordsRunLabel(progress: FeedMapPublishProgress, step: string): string {
  return `${progress.index} of ${progress.total} · ${progress.record.name} · ${step}`
}

/** The status note after a Save that leaves the feed paused; while on, pipelineOnFact is the line. */
export function savedStatusNote(input: { published: FeedMapPublishRecord[] }): string {
  const names = input.published.map((record) => record.name).filter(Boolean)
  if (names.length > 0) {
    return `${names.join(' and ')} published · Saved · paused.`
  }
  return 'Saved · paused.'
}
