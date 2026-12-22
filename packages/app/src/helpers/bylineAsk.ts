import { relationIds } from '~/helpers/relationIds'

type BylineAskInput = {
  /** The post's `authors` now. */
  authors: unknown
  hasPublishedAnchor: boolean
  /**
   * The pending-diff entry for `authors`, when this snapshot changes it. Absent means the
   * published version names the same authors as the snapshot.
   */
  pendingAuthors?: { previousPublishedValue?: unknown } | null
}

/**
 * Publish asks who wrote a post when the snapshot names nobody (0249), unless the published
 * version names nobody too: that post was published with no byline by choice, and an update keeps it.
 */
export function bylineAskNeeded({ authors, hasPublishedAnchor, pendingAuthors }: BylineAskInput): boolean {
  if (relationIds(authors).length > 0) return false
  if (!hasPublishedAnchor) return true
  return publishedWithNoByline({ authors, hasPublishedAnchor, pendingAuthors }) === false
}

/** True when the published version names no author; false when it names one; null before a publish. */
export function publishedWithNoByline({
  authors,
  hasPublishedAnchor,
  pendingAuthors,
}: BylineAskInput): boolean | null {
  if (!hasPublishedAnchor) return null
  const published = pendingAuthors ? pendingAuthors.previousPublishedValue : authors
  return relationIds(published).length === 0
}

const LAST_BYLINE_KEY = 'permapress:last-byline'

/** The identity this device last published a post under (0249). Per device, like the estimate toggle. */
export function readLastByline(): string | null {
  if (typeof localStorage === 'undefined') return null
  try {
    return localStorage.getItem(LAST_BYLINE_KEY)
  } catch {
    return null
  }
}

export function writeLastByline(identityId: string): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(LAST_BYLINE_KEY, identityId)
  } catch {
    /* a private window: the suggestion falls back to the first identity */
  }
}

type BylineCandidate = { seedUid?: string | null; seedLocalId?: string | null }

/** The id a post's `authors` stores for an identity: its uid once published, else its local id. */
export function bylineId(identity: BylineCandidate): string {
  return identity.seedUid || identity.seedLocalId || ''
}

/**
 * The suggested identity's id: the last byline when it is still listed, else the first. The last
 * byline may have been stored by local id before the identity had a uid.
 */
export function suggestedByline(identities: BylineCandidate[], last: string | null): string | null {
  const hit = last ? identities.find((i) => i.seedUid === last || i.seedLocalId === last) : undefined
  const pick = hit ?? identities[0]
  return pick ? bylineId(pick) : null
}

/** The identity the name field created for `name`, kept across tries of the save after it. */
export type CreatedByline = { name: string; id: string } | null

/**
 * The id to save as the byline for a typed name: the identity an earlier try created for the same
 * name, else a new one. A save that fails after the create leaves `held` set, so trying again saves
 * that identity instead of creating a second of the same name.
 */
export async function bylineIdForName(
  held: { current: CreatedByline },
  name: string,
  create: (displayName: string) => Promise<{ seedLocalId: string }>,
): Promise<string> {
  if (held.current?.name === name) return held.current.id
  const { seedLocalId } = await create(name)
  held.current = { name, id: seedLocalId }
  return seedLocalId
}
