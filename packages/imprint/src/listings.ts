import {
  hasNonEmptyTitle,
  homePublication,
  postPublishedTimeMs,
  postSummary,
  postTitle,
  publicationRelationKind,
  relationUid,
  relationUids,
  sameAttester,
  stringField,
  uniqueUids,
} from './seedData'
import { claimersOf, claimsOr, resolveClaimed, standInsClaimedBy, type ClaimReads } from './claims'
import { everySeed, type SeedPage, type SeedPageOptions } from './everySeed'
import { sealTimeMs } from './format'
import { postPath } from './paths'
import {
  orderPortfolioClips,
  portfolioClipFromData,
  portfolioSectionFields,
  type PortfolioClip,
  type PortfolioClipPost,
  type PortfolioSection,
} from './portfolio'

/** A seed as `@seedprotocol/query` returns it. Imprint does not depend on query; callers pass it in. */
export type ListedSeed = {
  seedUid: string
  schemaName?: string
  attester?: string
  timeCreated: number
  versionUid?: string
  data: Record<string, unknown>
}

/**
 * A version of a seed as of a time, as `@seedprotocol/query` takes it (0211). `asOf` is unix
 * seconds and leaves out attestations made after it, so a patch onto the pinned version is not read.
 */
export type ListedPin = { versionUid?: string; asOf?: number }

/** The query calls the listings need, bound to a source by the caller. */
export type ListingsQuery = {
  queryBySchema: (schemaName: string, options: SeedPageOptions) => Promise<SeedPage>
  /**
   * Many seeds in one set of requests, keyed by uid as passed. A seed is read at its pin when it
   * has one, and left out when it has no such version. One pin per seed per call.
   */
  getSeeds: (
    seedUids: readonly string[],
    options?: { hydrateStorage?: boolean; pins?: ReadonlyMap<string, ListedPin> },
  ) => Promise<Map<string, ListedSeed>>
} & ClaimReads

/** What a portfolio's public page lists: Featured, then each section's clips in its order (0200). */
export type PortfolioListing = {
  featured: PortfolioClip[]
  sections: PortfolioSection[]
}

export type PostDirectoryCard = {
  post: ListedSeed
  publication: ListedSeed | null
  href: string
}

export type DirectoryRow = {
  seed: ListedSeed
  latestChildSeal: number
  postCount: number
}

const LIST_CAP = 500
/** How many posts' bodies one request asks for. */
const BODIES_AT_ONCE = 250

function byNewestPublished(a: ListedSeed, b: ListedSeed): number {
  return (
    postPublishedTimeMs(b.data, b.timeCreated) - postPublishedTimeMs(a.data, a.timeCreated)
  )
}

/**
 * Titles this identity has sealed into, first-seen in newest-post order.
 * Study 12 §06: derived from sealed posts, not Publication.admins.
 */
export function publicationsFromPosts<T extends ListedSeed>(
  posts: ListedSeed[],
  pubs: ReadonlyMap<string, T>,
): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const post of posts) {
    const pub = homePublication(post, pubs)
    if (!pub) continue
    const key = pub.seedUid.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(pub)
  }
  return out
}

/** A list relation's entries in order: uids, or the objects query expanded them to. */
function relationValues(value: unknown): unknown[] {
  if (Array.isArray(value)) return value.filter((v) => relationUid(v))
  return relationUids(value)
}

/** Both attesters known and different is someone else's seed; an unknown one isn't proof against. */
function sameAttesterOrUnknown(a: string | undefined, b: string | undefined): boolean {
  if (!a?.trim() || !b?.trim()) return true
  return sameAttester(a, b)
}

/** Seeds, or a `getSeeds` result, by lowercase uid, whatever spelling each uid was passed in. */
function byUid(seeds: readonly ListedSeed[] | ReadonlyMap<string, ListedSeed>): Map<string, ListedSeed> {
  const list = Array.isArray(seeds) ? seeds : [...(seeds as ReadonlyMap<string, ListedSeed>).values()]
  return new Map(list.map((seed) => [seed.seedUid.toLowerCase(), seed]))
}

/**
 * A directory: the seeds with a title that have at least one post, by their newest post's seal.
 * `keysOf` names the lowercase uids a post counts toward.
 */
function directoryRows(
  seeds: ListedSeed[],
  schema: 'publication' | 'identity',
  posts: ListedSeed[],
  keysOf: (post: ListedSeed) => string[],
): DirectoryRow[] {
  const latest = new Map<string, { at: number; count: number }>()
  for (const post of posts) {
    for (const key of keysOf(post)) {
      const prev = latest.get(key)
      latest.set(key, {
        at: prev ? Math.max(prev.at, post.timeCreated) : post.timeCreated,
        count: (prev?.count ?? 0) + 1,
      })
    }
  }
  return seeds
    .filter((p) => hasNonEmptyTitle(schema, p.data))
    .map((seed) => {
      const meta = latest.get(seed.seedUid.toLowerCase())
      return {
        seed,
        latestChildSeal: meta?.at ?? 0,
        postCount: meta?.count ?? 0,
      }
    })
    .filter((row) => row.postCount > 0)
    .sort((a, b) => b.latestChildSeal - a.latestChildSeal)
}

/** A clip's pin time (0211): when it was attested, in unix seconds. */
function pinTime(clip: ListedSeed): number {
  return Math.floor(sealTimeMs(clip.timeCreated) / 1000)
}

function pinKey(seedUid: string, pin: ListedPin): string {
  return `${seedUid} ${pin.versionUid?.toLowerCase() ?? ''}@${pin.asOf ?? ''}`
}

/**
 * The host's lists of sealed records (0082). `apps/reader` binds them to its server query; the
 * authoring app's Preview binds them to the browser's (0188, 0189), so both list the same posts.
 */
export function createListings(query: ListingsQuery) {
  const { queryBySchema, getSeeds } = query

  async function listPosts(heads: boolean): Promise<ListedSeed[]> {
    const { items } = await queryBySchema(
      'post',
      heads ? { limit: LIST_CAP, hydrateStorage: false, relations: 'uids' } : { limit: LIST_CAP },
    )
    return items
      .filter((p) => hasNonEmptyTitle('post', p.data))
      .sort(byNewestPublished)
  }

  /** Sealed posts with titles, newest first, with their bodies (a card's reading time). */
  async function allPosts(): Promise<ListedSeed[]> {
    return listPosts(false)
  }

  /**
   * The same posts without their bodies or related seeds, for lists that print no card. The
   * directories read only `publication` and `authors`, as uids.
   */
  async function postHeads(): Promise<ListedSeed[]> {
    return listPosts(true)
  }

  async function allPublications(): Promise<ListedSeed[]> {
    const { items } = await queryBySchema('publication', { limit: LIST_CAP })
    return items
  }

  async function allIdentities(): Promise<ListedSeed[]> {
    const { items } = await queryBySchema('identity', { limit: LIST_CAP })
    return items
  }

  /** Load publication seeds keyed by uid for kickers. */
  async function publicationsByUid(): Promise<Map<string, ListedSeed>> {
    return byUid(await allPublications())
  }

  /** Sealed posts with titles, newest first; unaffiliated posts kept (0101). Kicker is the title the post is in (0132). */
  async function postDirectory(): Promise<PostDirectoryCard[]> {
    const [posts, pubs] = await Promise.all([allPosts(), publicationsByUid()])
    return posts.map((post) => {
      const publication = homePublication(post, pubs)
      return { post, publication, href: postPath(post, publication) }
    })
  }

  /**
   * The title’s archive: every post that is in it, not posts that point at it (0132), newest first.
   * Only the title's wallet can put a post in it, so its posts are read by wallet: heads first, then
   * the bodies of those in the title, which the item cache may have. A post unpublished between the
   * two is left out. Rejects if any read fails, so a short archive is never cached as the whole.
   */
  async function postsForPublication(
    publication: { seedUid: string; attester?: string; data: Record<string, unknown> },
  ): Promise<ListedSeed[]> {
    if (!publication.attester) return []
    const heads = (await everySeed(queryBySchema, 'post', { attesters: [publication.attester] }))
      .filter((p) => publicationRelationKind(p, publication) === 'match' && hasNonEmptyTitle('post', p.data))
      .sort(byNewestPublished)
    const posts: ListedSeed[] = []
    for (let i = 0; i < heads.length; i += BODIES_AT_ONCE) {
      const uids = heads.slice(i, i + BODIES_AT_ONCE).map((p) => p.seedUid)
      const read = byUid(await getSeeds(uids))
      posts.push(...uids.flatMap((uid) => read.get(uid.toLowerCase()) ?? []))
    }
    return posts
  }

  /** The posts that name this identity, or a stand-in it has claimed (0348). */
  async function postsForIdentity(
    identitySeedUid: string,
  ): Promise<{ posts: ListedSeed[]; claimsUnread: boolean }> {
    const own = identitySeedUid.toLowerCase()
    const claimed = async (): Promise<string[]> => {
      const identity = byUid(await getSeeds([own], { hydrateStorage: false })).get(own)
      return identity ? (await standInsClaimedBy(identity, query)).map((s) => s.seedUid.toLowerCase()) : []
    }
    const [posts, { value: standIns, claimsUnread }] = await Promise.all([allPosts(), claimsOr([], claimed())])
    const names = new Set([own, ...standIns])
    return {
      posts: posts.filter((p) => relationUids(p.data.authors).some((u) => names.has(u.toLowerCase()))),
      claimsUnread,
    }
  }

  /**
   * The faces in a title's head: its admins and staff, else the authors of its posts. A claimed
   * stand-in is its claimer (0348).
   */
  async function publicationPeople(
    publication: { data: Record<string, unknown> },
    posts: ListedSeed[],
  ): Promise<{ people: ListedSeed[]; claimsUnread: boolean }> {
    const roster = uniqueUids([
      ...relationUids(publication.data.admins),
      ...relationUids(publication.data.staff),
    ])
    const uids = roster.length
      ? roster
      : uniqueUids(posts.flatMap((p) => relationUids(p.data.authors)))
    if (!uids.length) return { people: [], claimsUnread: false }
    const read = byUid(await getSeeds(uids))
    const { identities, claimsUnread } = await resolveClaimed(
      uids.flatMap((uid) => read.get(uid.toLowerCase()) ?? []),
      query,
    )
    return { people: identities, claimsUnread }
  }

  /**
   * The posts clips pin (0205), keyed by clip uid: each at the version its clip names, as of the
   * clip's attestation (0211), so a patch Publish of the post after the pin doesn't change the
   * card. A post is the portfolio's only when the same wallet attested both, and an attester we
   * can't read is not proof (0132); otherwise, or when the version can't be read, the clip stands
   * on its own words. The card prints a title, a summary and a link, so nothing is hydrated: no
   * post body or title cover is downloaded. Two calls: the heads (attester, path, publication),
   * then the pinned versions with the publications, plus one for each further pin of a post that
   * two clips pin differently.
   */
  async function pinnedPosts(
    portfolio: ListedSeed,
    clips: readonly ListedSeed[],
  ): Promise<Map<string, PortfolioClipPost>> {
    const wants = clips.flatMap((clip) => {
      const postUid = relationUid(clip.data.post)?.toLowerCase()
      if (!postUid) return []
      const versionUid = stringField(clip.data, 'postVersion')
      const pin: ListedPin | null = versionUid ? { versionUid, asOf: pinTime(clip) } : null
      return [{ clipUid: clip.seedUid.toLowerCase(), postUid, pin }]
    })
    if (!wants.length) return new Map()
    const heads = byUid(await getSeeds(uniqueUids(wants.map((w) => w.postUid)), { hydrateStorage: false }))
    const owned = wants.filter((w) => sameAttester(heads.get(w.postUid)?.attester, portfolio.attester))

    // getSeeds reads a seed at one pin per call, so a post's second pin goes in the next call.
    const rounds: Map<string, ListedPin>[] = []
    const roundOfPin = new Map<string, number>()
    for (const { postUid, pin } of owned) {
      if (!pin) continue
      const key = pinKey(postUid, pin)
      if (roundOfPin.has(key)) continue
      let round = rounds.findIndex((pins) => !pins.has(postUid))
      if (round < 0) round = rounds.push(new Map()) - 1
      rounds[round]!.set(postUid, pin)
      roundOfPin.set(key, round)
    }
    const pubUids = uniqueUids(
      owned.flatMap((w) => relationUid(heads.get(w.postUid)!.data.publication) ?? []),
    )
    const reads = await Promise.all(
      (rounds.length ? rounds : [new Map<string, ListedPin>()]).map(async (pins, i) => {
        const uids = [...pins.keys(), ...(i === 0 ? pubUids : [])]
        return uids.length ? byUid(await getSeeds(uids, { hydrateStorage: false, pins })) : new Map<string, ListedSeed>()
      }),
    )

    const out = new Map<string, PortfolioClipPost>()
    for (const { clipUid, postUid, pin } of owned) {
      const head = heads.get(postUid)!
      const post = pin ? reads[roundOfPin.get(pinKey(postUid, pin))!]!.get(postUid) : head
      if (!post) continue
      const pubUid = relationUid(head.data.publication)
      const publication = pubUid ? reads[0]!.get(pubUid.toLowerCase()) : undefined
      const home = publication
        ? homePublication(head, new Map([[publication.seedUid.toLowerCase(), publication]]))
        : null
      out.set(clipUid, {
        title: postTitle(post.data),
        summary: postSummary(post.data),
        href: postPath(head, home),
      })
    }
    return out
  }

  /**
   * A portfolio's sections and Featured, read live (principle 32). The sections are read in one
   * `getSeeds` and the clips in one more, every uid once. Saved copies are not
   * downloaded: the card says a copy exists, it never opens one (0199). Sections and clips are the
   * portfolio's only when its wallet attested them; others, and revoked clips, are left out.
   */
  async function portfolioListing(portfolio: ListedSeed): Promise<PortfolioListing> {
    const sectionValues = relationValues(portfolio.data.sections)
    const sectionUids = sectionValues.filter((v): v is string => typeof v === 'string')
    const fetchedSections = sectionUids.length
      ? byUid(await getSeeds(sectionUids, { hydrateStorage: false }))
      : new Map<string, ListedSeed>()
    const sections = sectionValues.map((value) =>
      typeof value === 'string' ? fetchedSections.get(value.toLowerCase()) : (value as ListedSeed),
    ).filter(
      (s): s is ListedSeed =>
        !!s && !!relationUid(s) && sameAttesterOrUnknown(s.attester, portfolio.attester),
    )
    const sectionRows = sections.map((section) => {
      const fields = portfolioSectionFields(section as unknown as Record<string, unknown>)
      return {
        id: relationUid(section)!,
        fields,
        clipUids: relationUids(fields.data.clips),
      }
    })
    const featuredUids = relationUids(portfolio.data.featured)
    const uids = uniqueUids([...sectionRows.flatMap((s) => s.clipUids), ...featuredUids])

    const records = uids.length
      ? [...(await getSeeds(uids, { hydrateStorage: false })).values()].filter((record) =>
          sameAttesterOrUnknown(record.attester, portfolio.attester),
        )
      : []
    const posts = await pinnedPosts(portfolio, records)
    const clips = new Map<string, PortfolioClip>()
    for (const record of records) {
      const key = record.seedUid.toLowerCase()
      clips.set(key, portfolioClipFromData(record.seedUid, record.data, posts.get(key) ?? null))
    }
    const pick = (list: string[]) =>
      list.map((uid) => clips.get(uid.toLowerCase())).filter((c): c is PortfolioClip => !!c)

    return {
      featured: pick(featuredUids).slice(0, 3),
      sections: sectionRows.map(({ id, fields, clipUids }) => ({
        id,
        name: fields.name,
        view: fields.view,
        order: fields.order,
        clips: orderPortfolioClips(pick(clipUids), fields.order),
      })),
    }
  }

  /** Publications that have ≥1 sealed post with a title, sorted by latest child seal. */
  async function publicationDirectory(): Promise<DirectoryRow[]> {
    const [pubs, posts] = await Promise.all([allPublications(), postHeads()])
    const pubsByUid = byUid(pubs)
    return directoryRows(pubs, 'publication', posts, (post) => {
      const home = homePublication(post, pubsByUid)
      return home ? [home.seedUid.toLowerCase()] : []
    })
  }

  /**
   * Identities that have signed ≥1 sealed post, sorted by latest child seal. A claimed stand-in has
   * no row: its posts count toward its claimer (0348).
   */
  async function identityDirectory(): Promise<{ rows: DirectoryRow[]; claimsUnread: boolean }> {
    const [idents, posts] = await Promise.all([allIdentities(), postHeads()])
    const { value: claimers, claimsUnread } = await claimsOr(new Map<string, ListedSeed>(), claimersOf(idents, query))
    // A claimer past the list's cap still gets the row its stand-in had.
    const listed = byUid([...claimers.values(), ...idents])
    const rows = directoryRows([...listed.values()], 'identity', posts, (post) =>
      uniqueUids(
        relationUids(post.data.authors).map((uid) => {
          const own = uid.toLowerCase()
          return claimers.get(own)?.seedUid.toLowerCase() ?? own
        }),
      ),
    )
    return { rows, claimsUnread }
  }

  return {
    allPosts,
    postHeads,
    allPublications,
    allIdentities,
    publicationsByUid,
    postDirectory,
    postsForPublication,
    postsForIdentity,
    publicationPeople,
    portfolioListing,
    publicationDirectory,
    identityDirectory,
  }
}

export type Listings = ReturnType<typeof createListings>
