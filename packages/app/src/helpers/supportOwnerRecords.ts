import { relationUid } from '@permapress/imprint'
import { queryBySchema } from '@seedprotocol/query'

/**
 * The owner's publications and identities for support mode (0219). A staff browser has no
 * local Seed store for the owner, so these are read from the network with query, filtered to
 * the seeds one of the owner's addresses attested ("Request: `queryBySchema` filtered by attester").
 */
const LIMIT = 100

export type OwnerRecordRow = {
  seedUid: string
  name?: string
  displayName?: string
  keptFor?: string
}

type RecordLike = {
  seedUid: string
  data: Readonly<Record<string, unknown>>
}

function text(data: Readonly<Record<string, unknown>>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = data[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return undefined
}

/** Records shaped like the page's `useItems` rows. */
export function ownerRows(records: readonly RecordLike[]): OwnerRecordRow[] {
  return records.map((r) => ({
    seedUid: r.seedUid,
    name: text(r.data, 'name', 'displayName', 'display_name'),
    displayName: text(r.data, 'displayName', 'display_name', 'name'),
    keptFor: relationUid(r.data.keptFor) ?? undefined,
  }))
}

export async function readOwnerRecords(attesters: readonly string[]): Promise<{
  publications: OwnerRecordRow[]
  identities: OwnerRecordRow[]
}> {
  const [publications, identities] = await Promise.all([
    queryBySchema('publication', { attesters, limit: LIMIT, source: 'remote' }),
    queryBySchema('identity', { attesters, limit: LIMIT, source: 'remote' }),
  ])
  return {
    publications: ownerRows(publications.items),
    identities: ownerRows(identities.items),
  }
}
