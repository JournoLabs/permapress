/**
 * Your posts in a portfolio (0197, 0205): the posts a clip can pin, and what a pinned version says.
 * Both read the version and its attested rows on this device, never the post's current values,
 * which may hold edits that aren't published.
 */
import { useMemo } from 'react'
import { useItems, useLiveQuery } from '@seedprotocol/react'
import { BaseDb, metadata, seeds, versions, type IItem } from '@seedprotocol/sdk'
import { and, inArray, or } from 'drizzle-orm'
import {
  pinnableVersion,
  pinnedPostWords,
  postVersionNumber,
  type PinnedPostWords,
  type PostMetadataRow,
  type PostVersionRow,
} from '~/helpers/portfolioWork'
import { isInTrash, useTrashItems } from '~/helpers/trash'

const WORD_PROPERTIES = ['title', 'summary', 'datePublished', 'slug']

type VersionRow = PostVersionRow & { seedLocalId?: string | null }
type WordRow = PostMetadataRow & { seedLocalId?: string | null }
type ClipRef = Pick<IItem<any>, 'seedLocalId' | 'seedUid'>

export type PinnablePost = {
  item: IItem<any>
  seedUid: string
  /** The version a new clip pins: the newest attested one. */
  versionUid: string
  versionNumber: number
  attestedAt: number | null
  words: PinnedPostWords
}

function db() {
  return BaseDb.isAppDbReady() ? BaseDb.getAppDb() : null
}

function useVersionRows(seedLocalIds: string[]): VersionRow[] | undefined {
  const key = [...seedLocalIds].sort().join(',')
  const query = useMemo(() => {
    const appDb = db()
    if (!appDb || !key) return null
    return appDb
      .select({
        seedLocalId: versions.seedLocalId,
        localId: versions.localId,
        uid: versions.uid,
        createdAt: versions.createdAt,
        attestationCreatedAt: versions.attestationCreatedAt,
        revokedAt: versions.revokedAt,
      })
      .from(versions)
      .where(inArray(versions.seedLocalId, key.split(',')))
  }, [key])
  return useLiveQuery(query) as VersionRow[] | undefined
}

function useWordRows(seedLocalIds: string[]): WordRow[] | undefined {
  const key = [...seedLocalIds].sort().join(',')
  const query = useMemo(() => {
    const appDb = db()
    if (!appDb || !key) return null
    return appDb
      .select({
        seedLocalId: metadata.seedLocalId,
        propertyName: metadata.propertyName,
        propertyValue: metadata.propertyValue,
        uid: metadata.uid,
        versionUid: metadata.versionUid,
        versionLocalId: metadata.versionLocalId,
        attestationCreatedAt: metadata.attestationCreatedAt,
        createdAt: metadata.createdAt,
        revokedAt: metadata.revokedAt,
      })
      .from(metadata)
      .where(and(inArray(metadata.seedLocalId, key.split(',')), inArray(metadata.propertyName, WORD_PROPERTIES)))
  }, [key])
  return useLiveQuery(query) as WordRow[] | undefined
}

function bySeed<R extends { seedLocalId?: string | null }>(rows: readonly R[] | undefined, seedLocalId: string): R[] {
  return (rows ?? []).filter((r) => r.seedLocalId === seedLocalId)
}

/**
 * The author's published posts, newest first, each with the version a clip would pin. A post with
 * no attested, unrevoked version (a draft, or one Unpublished) isn't offered; nor is one in Trash.
 */
export function useYourPosts(): { posts: PinnablePost[]; loading: boolean } {
  const { items, isLoading } = useItems({ modelName: 'Post', includeEas: true, addressFilter: 'owned' })
  const trash = useTrashItems()
  const candidates = useMemo(
    () =>
      ((items ?? []) as IItem<any>[]).filter(
        (p) => !!p.seedUid && !!p.seedLocalId && !(trash && isInTrash('Post', p, trash)),
      ),
    [items, trash],
  )
  const ids = useMemo(() => candidates.map((p) => p.seedLocalId!), [candidates])
  const versionRows = useVersionRows(ids)
  const wordRows = useWordRows(ids)

  const posts = useMemo(() => {
    const out: PinnablePost[] = []
    for (const item of candidates) {
      const pin = pinnableVersion(bySeed(versionRows, item.seedLocalId!))
      if (!pin) continue
      out.push({
        item,
        seedUid: item.seedUid!,
        versionUid: pin.uid,
        versionNumber: pin.number,
        attestedAt: pin.row.attestationCreatedAt ?? null,
        words: pinnedPostWords(bySeed(wordRows, item.seedLocalId!), { uid: pin.uid, localId: pin.row.localId }),
      })
    }
    return out.sort((a, b) => (b.attestedAt ?? 0) - (a.attestedAt ?? 0))
  }, [candidates, versionRows, wordRows])

  const loading = isLoading || trash === undefined || (ids.length > 0 && (!versionRows || !wordRows))
  return { posts, loading }
}

/**
 * When a clip was attested (ms), from its seed row on this device; null while it is unpublished.
 * The site reads a pinned version as of that time (0211).
 */
function useClipAttestedAt(clip: ClipRef | undefined): { at: number | null; loading: boolean } {
  const localId = clip?.seedLocalId ?? ''
  const uid = clip?.seedUid ?? ''
  const query = useMemo(() => {
    const appDb = db()
    if (!appDb || (!localId && !uid)) return null
    return appDb
      .select({ attestationCreatedAt: seeds.attestationCreatedAt })
      .from(seeds)
      .where(localId ? inArray(seeds.localId, [localId]) : inArray(seeds.uid, [uid]))
  }, [localId, uid])
  const rows = useLiveQuery(query) as Array<{ attestationCreatedAt: number | null }> | undefined
  return { at: rows?.[0]?.attestationCreatedAt ?? null, loading: !!query && rows === undefined }
}

/**
 * A pinned post as this device holds it: the pinned version's number among the post's attested
 * versions, and its words. Once `clip` is published, the words are the version as of the clip's
 * attestation, which is what the site prints; before that, the version as it stands, which is
 * what the site will print after Publish. `number` is null when that version isn't on this
 * device, and `words` null when the post isn't or the version is revoked: the site drops a pin it
 * can't read, and the card stands on the clip's own words.
 */
export function usePinnedPost(
  postRef: string,
  versionUid: string,
  clip?: ClipRef,
): {
  seedLocalId: string | null
  seedUid: string | null
  number: number | null
  words: PinnedPostWords | null
  /** The device hasn't answered yet: say nothing about the pin rather than something wrong. */
  loading: boolean
} {
  const ref = postRef.trim()
  const seedQuery = useMemo(() => {
    const appDb = db()
    if (!appDb || !ref) return null
    return appDb
      .select({ localId: seeds.localId, uid: seeds.uid })
      .from(seeds)
      .where(or(inArray(seeds.uid, [ref]), inArray(seeds.localId, [ref])))
  }, [ref])
  const seedRows = useLiveQuery(seedQuery) as Array<{ localId: string | null; uid: string | null }> | undefined
  const seed = seedRows?.[0]
  const ids = useMemo(() => (seed?.localId ? [seed.localId] : []), [seed?.localId])
  const versionRows = useVersionRows(ids)
  const wordRows = useWordRows(ids)
  const clipAttested = useClipAttestedAt(clip)
  const asOf = clipAttested.at

  return useMemo(() => {
    if (!ref || !versionUid) return { seedLocalId: null, seedUid: null, number: null, words: null, loading: false }
    if (!seedRows) return { seedLocalId: null, seedUid: null, number: null, words: null, loading: true }
    if (!seed?.localId) return { seedLocalId: null, seedUid: null, number: null, words: null, loading: false }
    if (!versionRows || !wordRows || clipAttested.loading) {
      return { seedLocalId: seed.localId, seedUid: seed.uid ?? null, number: null, words: null, loading: true }
    }
    const number = postVersionNumber(versionRows, versionUid)
    const row = versionRows.find((r) => r.uid?.toLowerCase() === versionUid.toLowerCase())
    const words = row?.revokedAt ? null : pinnedPostWords(wordRows, { uid: versionUid, localId: row?.localId, asOf })
    return { seedLocalId: seed.localId, seedUid: seed.uid ?? null, number, words, loading: false }
  }, [ref, seedRows, seed?.localId, seed?.uid, versionUid, versionRows, wordRows, asOf, clipAttested.loading])
}
