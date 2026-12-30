import {
  everySeed,
  homePublication,
  publicationRoster,
  relationUid,
  relationUids,
  sameAttester,
  standInsClaimedBy,
  type ListedSeed,
} from '@permapress/imprint'
import type { SiteSettings } from '../../site-settings.mjs'
import {
  siteClaimsByIdentity,
  siteGetClaims,
  siteGetSeeds,
  siteQueryBySchema,
  type SeedRecord,
} from './query'
import { siteConfig } from './siteConfig'

/**
 * What this site shows (0357): the whole network less the hidden ids, or only the listed titles and
 * what belongs to them. Every route and list asks here, and none decides for itself.
 */

/** `unsure`: only a claim could show it, and EAS didn't answer for claims. */
export type Shown = 'yes' | 'no' | 'unsure'

export type SiteScope = {
  /** Listed titles that are live and not hidden, in `SITE_TITLES` order. Empty with `network`. */
  titles(): Promise<SeedRecord[]>
  /** Rejects when a read it needs fails. */
  shows(seed: ListedSeed): Promise<Shown>
  /**
   * `shows` for a person named on a page the site already shows: a byline, or a title's people.
   * Whoever a shown title or post names has a page here unless hidden, so this reads nothing.
   */
  showsNamed(person: ListedSeed): boolean
  /** The seeds the site shows, in the same order. Rejects when it is unsure of one. */
  keep<T extends ListedSeed>(seeds: T[]): Promise<T[]>
  /**
   * Lowercase uids of the seeds the owner hid: by id, or a post by its title. One that is only not
   * listed isn't among them. Rejects when a read it needs fails.
   */
  hides(seeds: ListedSeed[]): Promise<Set<string>>
}

/** What the rules read: the subset of `./query` this calls. */
export type ScopeReads = {
  queryBySchema: typeof siteQueryBySchema
  getSeeds: typeof siteGetSeeds
  getClaims: typeof siteGetClaims
  claimsByIdentity: typeof siteClaimsByIdentity
}

/** How long the people named on the listed titles are remembered. */
const PEOPLE_MS = 15_000

const key = (uid: string) => uid.toLowerCase()

export function createSiteScope(site: SiteSettings, reads: ScopeReads): SiteScope {
  const listed = new Set(site.titles)

  async function titles(): Promise<SeedRecord[]> {
    if (!site.titles.length) return []
    const read = await reads.getSeeds(site.titles)
    const live = new Map([...read.values()].map((seed) => [key(seed.seedUid), seed]))
    return site.titles.flatMap((uid) => {
      const title = live.get(uid)
      return title?.schemaName === 'publication' && !site.hidden.has(uid) ? [title] : []
    })
  }

  /** Lowercase uids of the identities the titles name, and of the authors of the posts they show. */
  async function readPeople(): Promise<Set<string>> {
    const shown = await titles()
    const attesters = shown.flatMap((title) => title.attester || [])
    // With no wallet to ask for, the read would be everyone's.
    const heads = attesters.length ? await everySeed(reads.queryBySchema, 'post', { attesters }) : []
    const byUid = new Map(shown.map((title) => [key(title.seedUid), title]))
    const posts = heads.filter((post) => !site.hidden.has(key(post.seedUid)) && homePublication(post, byUid))
    return new Set(
      [
        ...shown.flatMap((title) => publicationRoster(title.data)),
        ...posts.flatMap((post) => relationUids(post.data.authors)),
      ].map(key),
    )
  }

  let remembered: { people: Promise<Set<string>>; until: number } | null = null

  /** `readPeople`, one read at a time and kept for 15 s from its start. A failed read isn't kept. */
  function people(): Promise<Set<string>> {
    const now = Date.now()
    if (remembered && now < remembered.until) return remembered.people
    const mine = { people: readPeople(), until: Infinity }
    remembered = mine
    mine.people.then(
      () => (mine.until = now + PEOPLE_MS),
      () => {
        if (remembered === mine) remembered = null
      },
    )
    return mine.people
  }

  async function showsPerson(identity: ListedSeed, named: ReadonlySet<string>): Promise<Shown> {
    if (named.has(key(identity.seedUid))) return 'yes'
    try {
      const claimed = await standInsClaimedBy(identity, reads)
      return claimed.some((standIn) => named.has(key(standIn.seedUid))) ? 'yes' : 'no'
    } catch (err) {
      console.warn('claim read failed', err)
      return 'unsure'
    }
  }

  /** The `titles` rules. One read of the titles, and one of the people, for the whole list. */
  async function inTitles(seeds: ListedSeed[]): Promise<Shown[]> {
    let live: Promise<Map<string, SeedRecord>> | undefined
    const liveTitles = () => (live ??= titles().then((all) => new Map(all.map((t) => [key(t.seedUid), t]))))
    return Promise.all(
      seeds.map(async (seed): Promise<Shown> => {
        if (site.hidden.has(key(seed.seedUid))) return 'no'
        switch (seed.schemaName) {
          case 'publication':
            return listed.has(key(seed.seedUid)) ? 'yes' : 'no'
          case 'post': {
            const title = relationUid(seed.data.publication)
            if (!title || !listed.has(key(title))) return 'no'
            return homePublication(seed, await liveTitles()) ? 'yes' : 'no'
          }
          case 'identity':
            return showsPerson(seed, await people())
          case 'portfolio':
            return [...(await liveTitles()).values()].some((t) => sameAttester(t.attester, seed.attester)) ? 'yes' : 'no'
          default:
            return 'no'
        }
      }),
    )
  }

  async function hides(seeds: ListedSeed[]): Promise<Set<string>> {
    if (!site.hidden.size) return new Set()
    const hiddenTitleOf = (seed: ListedSeed) => {
      const title = seed.schemaName === 'post' ? relationUid(seed.data.publication) : null
      return title && site.hidden.has(key(title)) ? key(title) : null
    }
    const uids = [...new Set(seeds.flatMap((seed) => hiddenTitleOf(seed) ?? []))]
    const read = uids.length ? await reads.getSeeds(uids) : new Map<string, SeedRecord>()
    const hidden = new Map([...read.values()].map((seed) => [key(seed.seedUid), seed]))
    const isHidden = (seed: ListedSeed) => {
      if (site.hidden.has(key(seed.seedUid))) return true
      const uid = hiddenTitleOf(seed)
      if (!uid) return false
      const title = hidden.get(uid)
      // Unpublished, so nothing says whose title it was: its posts stay hidden.
      if (!title) return true
      return title.schemaName === 'publication' && !!homePublication(seed, hidden)
    }
    return new Set(seeds.filter(isHidden).map((seed) => key(seed.seedUid)))
  }

  /** The `network` rules: everything the owner didn't hide. */
  async function inNetwork(seeds: ListedSeed[]): Promise<Shown[]> {
    const hidden = await hides(seeds)
    return seeds.map((seed) => (hidden.has(key(seed.seedUid)) ? 'no' : 'yes'))
  }

  const answers = site.scope === 'titles' ? inTitles : inNetwork

  return {
    titles,
    async shows(seed) {
      return (await answers([seed]))[0]!
    },
    showsNamed: (person) => !site.hidden.has(key(person.seedUid)),
    async keep(seeds) {
      const shown = await answers(seeds)
      if (shown.includes('unsure')) throw new Error('EAS did not answer for claims, so the list may be short.')
      return seeds.filter((_, i) => shown[i] === 'yes')
    },
    hides,
  }
}

export const siteScope: SiteScope = createSiteScope(siteConfig(), {
  queryBySchema: siteQueryBySchema,
  getSeeds: siteGetSeeds,
  getClaims: siteGetClaims,
  claimsByIdentity: siteClaimsByIdentity,
})

/** What a page is, for what it asks of search engines. */
export type PageKind = 'title' | 'post' | 'person' | 'portfolio' | 'list' | 'missing'

/**
 * Whether search engines may index a page (0357): permapress.xyz's always, an owner's network site's
 * with `SITE_INDEX=on`, or when it is a title listed there or a post in one (0362), and a titles
 * site's but for people's pages. Its 404 never. `titleUid` is the title a `title` or `post` page is
 * of. What a title says of itself has no part in this: anyone's can claim this site's address.
 */
export function pageIndexed(site: SiteSettings, kind: PageKind, titleUid?: string | null): boolean {
  if (site.permapress) return true
  if (kind === 'missing') return false
  if (site.scope === 'titles') return kind !== 'person'
  if (site.index) return true
  return (kind === 'title' || kind === 'post') && !!titleUid && site.indexed.has(key(titleUid))
}

/**
 * What a route is, by scope: `home` and `open` answer everywhere, `record` answers for what
 * `siteScope` shows, `directory` lists the network, `handle` is permapress.xyz's own.
 */
export type RouteKind = 'home' | 'directory' | 'handle' | 'record' | 'open'

/**
 * Every page file's kind, by Astro's `routePattern`, and that of each route the Node build adds
 * (`own-server.mjs`). A new page is a 404 until it has one.
 */
export const ROUTES: Record<string, RouteKind> = {
  '/': 'home',
  '/404': 'open',
  '/500': 'open',
  '/network': 'directory',
  '/read': 'directory',
  '/posts': 'directory',
  '/publications': 'directory',
  '/identities': 'directory',
  '/@[handle]': 'handle',
  '/[pub]': 'record',
  '/[pub]/[post]': 'record',
  '/[pub]/[post]/v/[version]/[...view]': 'record',
  '/posts/[post]': 'record',
  '/posts/[post]/v/[version]/[...view]': 'record',
  '/posts/live': 'record',
  '/identities/[id]': 'record',
  '/portfolios/[id]': 'record',
  '/og/[theme]/[kind]/[segment]/[version].png': 'record',
  '/og/site.png': 'open',
  '/media/[tx]': 'open',
  '/branding/[file]': 'open',
  // The Node build's alone. On Vercel `/[pub]` answers the address, with its 404.
  '/health': 'open',
}

/** Whether this site answers a route at all. What a `record` route shows is `siteScope`'s to say. */
export function routeAllowed(site: SiteSettings, pattern: string): boolean {
  switch (Object.hasOwn(ROUTES, pattern) ? ROUTES[pattern] : undefined) {
    case 'home':
    case 'open':
    case 'record':
      return true
    case 'directory':
      return site.scope === 'network'
    case 'handle':
      return site.permapress
    default:
      return false
  }
}
