import {
  arweaveTxFromMedia,
  findPublish,
  portfolioPublishesFromChangelogs,
  publishesFromChangelog,
  type PortfolioListing,
  type PortfolioPublish,
  type PostPublish,
} from '@permapress/imprint'
import { siteGetSeed, siteGetSeeds, type GetSeedResult, type SeedRecord } from './query'

type PropertyEntry = Extract<NonNullable<GetSeedResult['changelog']>[number], { type: 'property' }>

/**
 * A post's Publishes, newest first (0253), with the Arweave transaction of each body and feature
 * image. EAS only: the Html and Image seeds name their transactions, so no body is read. A failed
 * read is an empty history with `failed` set: the panel prints the head without it, and the page
 * takes the short cache headers rather than being kept as a post with no history.
 */
export async function readPostHistory(post: SeedRecord): Promise<{ history: PostPublish[]; failed: boolean }> {
  try {
    const record = await siteGetSeed(post.seedUid, {
      include: 'changelog',
      changelog: { granularity: 'property' },
      hydrateStorage: false,
      relations: 'uids',
    })
    const history = publishesFromChangelog(
      (record?.changelog ?? []).filter((e): e is PropertyEntry => e.type === 'property'),
    )
    const storageUids = [...new Set(history.flatMap((p) => [p.htmlSeedUid, p.featureSeedUid].filter((u) => u !== null)))]
    const storage = storageUids.length ? await siteGetSeeds(storageUids, { hydrateStorage: false }) : new Map()
    const txOf = (uid: string | null) => {
      const seed = uid ? storage.get(uid) : null
      return seed ? arweaveTxFromMedia(seed.data) : null
    }
    return {
      history: history.map((p) => ({ ...p, bodyTx: txOf(p.htmlSeedUid), featureTx: txOf(p.featureSeedUid) })),
      failed: false,
    }
  } catch (err) {
    console.warn('post history read failed', post.seedUid, err)
    return { history: [], failed: true }
  }
}

/**
 * Property changelogs of many seeds from one `getSeeds` (Seed 0.8.2), by uid as given. A seed the
 * read leaves out has none. EAS only.
 */
async function propertyChangelogs(uids: readonly string[]): Promise<Map<string, PropertyEntry[]>> {
  const records = await siteGetSeeds(uids, {
    include: 'changelog',
    changelog: { granularity: 'property' },
    hydrateStorage: false,
    relations: 'uids',
  })
  return new Map(
    uids.map((uid) => [
      uid,
      (records.get(uid)?.changelog ?? []).filter((e): e is PropertyEntry => e.type === 'property'),
    ]),
  )
}

/**
 * A portfolio's Publishes, newest first (0277, 0296): the changelogs of the portfolio, each listed
 * section and each listed clip, read in one `getSeeds` and grouped across seeds, with the cover and
 * logo files. A failed read is an empty history, and the panel prints the head.
 */
export async function readPortfolioHistory(
  portfolio: SeedRecord,
  listing: PortfolioListing,
): Promise<PortfolioPublish[]> {
  try {
    const listedClips = [...listing.featured, ...listing.sections.flatMap((s) => s.clips)]
    const key = (uid: string) => uid.toLowerCase()
    const clipUids = [...new Set(listedClips.map((c) => key(c.id)))]
    const changelogs = await propertyChangelogs([
      ...new Set([key(portfolio.seedUid), ...listing.sections.map((s) => key(s.id)), ...clipUids]),
    ])
    const entriesOf = (uid: string) => changelogs.get(key(uid)) ?? []
    const history = portfolioPublishesFromChangelogs({
      portfolio: entriesOf(portfolio.seedUid),
      sections: listing.sections.map((s) => ({ seedUid: s.id, name: s.name, entries: entriesOf(s.id) })),
      clips: clipUids.map((uid) => ({ seedUid: uid, entries: entriesOf(uid) })),
      clipTitles: new Map(listedClips.map((c) => [c.id, c.title])),
      hiddenClips: listing.hiddenClips,
    })
    const imageUids = [...new Set(history.flatMap((p) => [p.coverSeedUid, p.logoSeedUid].filter((u) => u !== null)))]
    const images = imageUids.length ? await siteGetSeeds(imageUids, { hydrateStorage: false }) : new Map()
    const txOf = (uid: string | null) => {
      const seed = uid ? images.get(uid) : null
      return seed ? arweaveTxFromMedia(seed.data) : null
    }
    return history.map((p) => ({ ...p, coverTx: txOf(p.coverSeedUid), logoTx: txOf(p.logoSeedUid) }))
  } catch (err) {
    console.warn('portfolio history read failed', portfolio.seedUid, err)
    return []
  }
}

/** The post as of a Publish (0211). */
function readAt(post: SeedRecord, publish: PostPublish) {
  return siteGetSeed(post.seedUid, { versionUid: publish.versionUid, asOf: publish.at })
}

export type PostVersionView = {
  publish: PostPublish
  previous: PostPublish | null
  current: boolean
  read: SeedRecord
  /** Set on a `changes` view. Null when the Publish is the first, so there is nothing to compare. */
  before: SeedRecord | null
}

/** What a `/v/{version}` or `/v/{version}/changes` route shows. Null is a 404. */
export async function readPostVersion(
  post: SeedRecord,
  history: readonly PostPublish[],
  segment: string,
  changes: boolean,
): Promise<PostVersionView | null> {
  const found = findPublish(history, segment)
  if (!found || (changes && !found.previous)) return null
  const [read, before] = await Promise.all([
    readAt(post, found.publish),
    changes ? readAt(post, found.previous!) : null,
  ])
  if (!read || (changes && !before)) return null
  return { ...found, read, before }
}
