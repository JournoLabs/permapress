import { uidTrunc } from './slug'

/** The fields of Query's property changelog entry that history reads. */
export type PropertyChange = {
  at: number
  versionUid: string
  property: string
  attestationUid: string
  nextValue: unknown
}

/** One Publish (0253): every property attestation it made, newest Publish first in a history. */
export type PostPublish = {
  /** The time of its last attestation, so `asOf` reads all of it (0211). */
  at: number
  versionUid: string
  /** The Publish before this one used the same Version: a `patch`. */
  sharesVersion: boolean
  properties: { property: string; attestationUid: string }[]
  /** The Html and Image seeds in force after this Publish; a Publish may have changed neither. */
  htmlSeedUid: string | null
  featureSeedUid: string | null
  /** Arweave transactions of those seeds, once the host has read them. */
  bodyTx: string | null
  featureTx: string | null
}

/**
 * The attestations of one Publish span a few seconds. A later gap means another Publish: authors
 * don't publish twice inside a minute, and a repeated property or a new Version splits one anyway.
 */
export const PUBLISH_GAP_SECONDS = 60

export const snake = (property: string) => property.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

/**
 * Group a property changelog into Publishes (0253, 0257). `patch` keeps the version uid, so a
 * version can't name a row. Entries may arrive in any order.
 */
export function publishesFromChangelog(entries: readonly PropertyChange[]): PostPublish[] {
  const sorted = [...entries].sort((a, b) => a.at - b.at)
  const publishes: PostPublish[] = []
  let htmlSeedUid: string | null = null
  let featureSeedUid: string | null = null

  for (const entry of sorted) {
    const name = snake(entry.property)
    const last = publishes[publishes.length - 1]
    const samePublish =
      last &&
      last.versionUid === entry.versionUid &&
      entry.at - last.at <= PUBLISH_GAP_SECONDS &&
      !last.properties.some((p) => p.property === name)
    const publish: PostPublish = samePublish
      ? last
      : {
          at: entry.at,
          versionUid: entry.versionUid,
          sharesVersion: last?.versionUid === entry.versionUid,
          properties: [],
          htmlSeedUid,
          featureSeedUid,
          bodyTx: null,
          featureTx: null,
        }
    if (!samePublish) publishes.push(publish)
    publish.at = entry.at
    publish.properties.push({ property: name, attestationUid: entry.attestationUid })
    const value = typeof entry.nextValue === 'string' ? entry.nextValue : null
    if (name === 'html') publish.htmlSeedUid = htmlSeedUid = value
    if (name === 'feature_image') publish.featureSeedUid = featureSeedUid = value
  }
  return publishes.reverse()
}

const PROPERTY_LABELS: Record<string, string> = {
  title: 'title',
  summary: 'summary',
  html: 'body',
  feature_image: 'feature image',
  authors: 'byline',
  publication: 'publication',
  import_url: 'original page',
  date_published: 'published date',
  slug: 'address',
  earlier_versions: 'earlier versions setting',
}

/** Publishes that changed the post itself, past the first. Choosing to hide versions isn't one. */
export function changesSinceFirst(history: readonly PostPublish[]): number {
  const edits = history.filter((p) => p.properties.some((q) => q.property !== 'earlier_versions'))
  return Math.max(0, edits.length - 1)
}

/** `a, b and c`. */
export const listed = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`

/** What a collapsed row says it changed. A first Publish changed nothing. */
export function publishChangeLabel(publish: PostPublish, first: boolean): string {
  if (first) return 'First sealed'
  const labels = publish.properties.flatMap((p) => PROPERTY_LABELS[p.property] ?? [])
  return labels.length ? `Changed the ${listed(labels)}` : 'Changed the record'
}

/** `{version trunc}-{time}`: a version and a time (0211, 0253). */
export function publishSegment(publish: Pick<PostPublish, 'versionUid' | 'at'>): string {
  return `${uidTrunc(publish.versionUid)}-${publish.at}`
}

export function publishPath(postPath: string, publish: Pick<PostPublish, 'versionUid' | 'at'>): string {
  return `${postPath}/v/${publishSegment(publish)}`
}

/** The Publish a route segment names, and the one before it. */
export function findPublish(
  history: readonly PostPublish[],
  segment: string,
): { publish: PostPublish; previous: PostPublish | null; current: boolean } | null {
  const index = history.findIndex((p) => publishSegment(p) === segment.trim().toLowerCase())
  if (index < 0) return null
  return { publish: history[index]!, previous: history[index + 1] ?? null, current: index === 0 }
}
