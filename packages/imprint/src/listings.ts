import {
  hasNonEmptyTitle,
  homePublication,
  postPublishedTimeMs,
  postSummary,
  postTitle,
  relationUid,
  relationUids,
  sameAttester,
  stringField,
  uniqueUids,
  type AttestedSeed,
} from './seedData'
import { claimersOf, claimsOr, isIdentity, resolveClaimed, standInsClaimedBy, type ClaimReads } from './claims'
import { everySeed, type SeedPage, type SeedPageOptions } from './everySeed'
import { sealTimeMs } from './format'
import { homeAddressOf } from './homeAddress'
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

/** What part of the network the lists hold (0357). Left out, all of it. */
export type ListingsScope = {
  /** Set: lists read only these titles, and posts by their wallets. */
  titles?: () => Promise<ListedSeed[]>
  /** The seeds the site shows, in the same order. It rejects when it can't tell. */
  keep?: (seeds: ListedSeed[]) => Promise<ListedSeed[]>
  /** Lowercase uids of the seeds the owner hid, apart from those only not listed. It rejects when it can't tell. */
  hides?: (seeds: ListedSeed[]) => Promise<ReadonlySet<string>>
  /** This site's origin, so that a title whose own site this is isn't linked as another (0361). */
  origin?: string
}

/** What a portfolio's public page lists: Featured, then each section's clips in its order (0200). */
export type PortfolioListing = {
  featured: PortfolioClip[]
  sections: PortfolioSection[]
  /** Clips left out of both because the site hides the post they pin (0357), by lowercase uid. */
  hiddenClips: string[]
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

/** The identities a title names as its own: admins, then staff. */
export function publicationRoster(data: Record<string, unknown>): string[] {
  return uniqueUids([...relationUids(data.admins), ...relationUids(data.staff)])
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
 * With a `scope`, they hold only what that site shows.
 */
export function createListings(query: ListingsQuery, scope: ListingsScope = {}) {
  const { queryBySchema, getSeeds } = query
  const {
    titles: onlyTitles,
    keep = async (seeds: ListedSeed[]) => seeds,
    hides = async (): Promise<ReadonlySet<string>> => new Set<string>(),
    origin,
  } = scope

  /**
   * The posts in these titles (0132) that have a title of their own, newest first, without bodies.
   * Only a title's wallet can put a post in it, so they are read by wallet. Rejects if any page
   * fails, so a short list is never cached as the whole.
   */
  async function postsIn(titles: readonly AttestedSeed[], relations: 'expand' | 'uids'): Promise<ListedSeed[]> {
    const attesters = uniqueUids(titles.flatMap((title) => title.attester || []))
    // With no wallet to ask for, the read would be everyone's.
    if (!attesters.length) return []
    const byTitle = new Map(titles.map((title) => [title.seedUid.toLowerCase(), title]))
    const posts = (await everySeed(queryBySchema, 'post', { attesters, relations })).filter(
      (p) => homePublication(p, byTitle) && hasNonEmptyTitle('post', p.data),
    )
    return (await keep(posts)).sort(byNewestPublished)
  }

  /** No list loads a body: a card's reading time comes from the sealed word count (0243). */
  async function listPosts(relations: 'expand' | 'uids'): Promise<ListedSeed[]> {
    if (onlyTitles) return postsIn(await onlyTitles(), relations)
    const { items } = await queryBySchema('post', { limit: LIST_CAP, hydrateStorage: false, relations })
    return (await keep(items.filter((p) => hasNonEmptyTitle('post', p.data)))).sort(byNewestPublished)
  }

  /**
   * Sealed posts with titles, newest first, for lists that print cards. Related seeds are expanded:
   * a feature image's uid alone has no address.
   */
  async function allPosts(): Promise<ListedSeed[]> {
    return listPosts('expand')
  }

  /**
   * The same posts without their related seeds, for lists that print no card. The directories read
   * only `publication` and `authors`, as uids.
   */
  async function postHeads(): Promise<ListedSeed[]> {
    return listPosts('uids')
  }

  async function allPublications(): Promise<ListedSeed[]> {
    if (onlyTitles) return keep(await onlyTitles())
    const { items } = await queryBySchema('publication', { limit: LIST_CAP })
    return keep(items)
  }

  /** Identities before `keep`: the network's, or those the site's titles and their posts name. */
  async function namedIdentities(): Promise<ListedSeed[]> {
    if (!onlyTitles) return (await queryBySchema('identity', { limit: LIST_CAP })).items
    const [titles, posts] = await Promise.all([onlyTitles(), postHeads()])
    const uids = uniqueUids([
      ...titles.flatMap((title) => publicationRoster(title.data)),
      ...posts.flatMap((post) => relationUids(post.data.authors)),
    ])
    return uids.length ? [...(await getSeeds(uids)).values()].filter(isIdentity) : []
  }

  async function allIdentities(): Promise<ListedSeed[]> {
    return keep(await namedIdentities())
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
   * The title’s archive: every post that is in it, not posts that point at it (0132), newest first,
   * with the related seeds a card's image needs.
   */
  async function postsForPublication(
    publication: { seedUid: string; attester?: string; data: Record<string, unknown> },
  ): Promise<ListedSeed[]> {
    return postsIn([publication], 'expand')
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
   * stand-in is its claimer (0348). Someone the site hides is still named: the post is theirs (0357).
   */
  async function publicationPeople(
    publication: { data: Record<string, unknown> },
    posts: ListedSeed[],
  ): Promise<{ people: ListedSeed[]; claimsUnread: boolean }> {
    const roster = publicationRoster(publication.data)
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
   * two clips pin differently. A post the site doesn't show keeps its words, and links to its page on
   * its title's own site, if that is another site, else nowhere (0357, 0361);
   * a clip that pins one the owner hid is named in `hiddenClips`, whoever attested the post.
   */
  async function pinnedPosts(
    portfolio: ListedSeed,
    clips: readonly ListedSeed[],
  ): Promise<{ posts: Map<string, PortfolioClipPost>; hiddenClips: Set<string> }> {
    const wants = clips.flatMap((clip) => {
      const postUid = relationUid(clip.data.post)?.toLowerCase()
      if (!postUid) return []
      const versionUid = stringField(clip.data, 'postVersion')
      const pin: ListedPin | null = versionUid ? { versionUid, asOf: pinTime(clip) } : null
      return [{ clipUid: clip.seedUid.toLowerCase(), postUid, pin }]
    })
    if (!wants.length) return { posts: new Map(), hiddenClips: new Set() }
    const postUids = uniqueUids(wants.map((w) => w.postUid))
    const heads = byUid(await getSeeds(postUids, { hydrateStorage: false }))
    // A post that can't be read, such as an unpublished one, can still be hidden by its id.
    const hidden = await hides(postUids.map((uid) => heads.get(uid) ?? { seedUid: uid, timeCreated: 0, data: {} }))
    const hiddenClips = new Set(wants.flatMap((w) => (hidden.has(w.postUid) ? [w.clipUid] : [])))
    const owned = wants.filter((w) => !hidden.has(w.postUid) && sameAttester(heads.get(w.postUid)?.attester, portfolio.attester))

    const linked = byUid(await keep(uniqueUids(owned.map((w) => w.postUid)).map((uid) => heads.get(uid)!)))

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
      const path = postPath(head, home)
      const ownSite = homeAddressOf(home?.data)
      const elsewhere = ownSite && ownSite !== origin ? `${ownSite}${path}` : null
      out.set(clipUid, {
        title: postTitle(post.data),
        summary: postSummary(post.data),
        href: linked.has(postUid) ? path : elsewhere,
      })
    }
    return { posts: out, hiddenClips }
  }

  /**
   * A portfolio's sections and Featured, read live (principle 32). The sections are read in one
   * `getSeeds` and the clips in one more, every uid once. Saved copies are not
   * downloaded: the card says a copy exists, it never opens one (0199). Sections and clips are the
   * portfolio's only when its wallet attested them; others, and revoked clips, are left out. So is
   * a clip that pins a post the owner of the site hid, whatever else it says (0357).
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
    const { posts, hiddenClips } = await pinnedPosts(portfolio, records)
    const clips = new Map<string, PortfolioClip>()
    for (const record of records) {
      const key = record.seedUid.toLowerCase()
      if (hiddenClips.has(key)) continue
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
      hiddenClips: [...hiddenClips],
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
    const [idents, posts] = await Promise.all([namedIdentities(), postHeads()])
    const { value: claimers, claimsUnread } = await claimsOr(new Map<string, ListedSeed>(), claimersOf(idents, query))
    // A claimer past the list's cap still gets the row its stand-in had.
    const listed = await keep([...byUid([...claimers.values(), ...idents]).values()])
    const rows = directoryRows(listed, 'identity', posts, (post) =>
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
