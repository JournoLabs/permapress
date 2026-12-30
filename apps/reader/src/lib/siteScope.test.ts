// What a site shows (0357): the rules by record, what they read, the lists built on them, and the
// addresses each scope answers.
import { beforeEach, describe, expect, mock, setSystemTime, spyOn, test } from 'bun:test'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createListings } from '@permapress/imprint'
import { PERMAPRESS_SITE, readSiteSettings } from '../../site-settings.mjs'
import type { SeedRecord } from './query'

const OWNER = '0x1111111111111111111111111111111111111111'
const STRANGER = '0x2222222222222222222222222222222222222222'
const uid = (n: number) => `0x${n.toString(16).padStart(64, '0')}`

/** What EAS holds, newest last. */
const seeds = new Map<string, SeedRecord>()
/** Live claims: stand-in uid to claiming identity uid (0293). */
const claims = new Map<string, string>()
let reads: string[] = []
/** Reads that fail while set. */
const down = new Set<string>()
/** Called as each `queryBySchema` starts, to hold it open. */
let onQuery: () => Promise<void> = async () => {}

const seed = (n: number, schemaName: string, data: Record<string, unknown> = {}, attester: string | undefined = OWNER) =>
  ({ seedUid: uid(n), schemaName, attester, timeCreated: n, versionUid: uid(n), data }) as SeedRecord
const add = (...args: Parameters<typeof seed>) => {
  const made = seed(...args)
  seeds.set(made.seedUid, made)
  return made
}
const read = (name: string) => {
  reads.push(name)
  if (down.has(name)) throw new Error(`${name} did not answer`)
}

const query = {
  queryBySchema: async (
    schema: string,
    { limit = 100, skip = 0, attesters }: { limit?: number; skip?: number; attesters?: readonly string[] } = {},
  ) => {
    read(attesters ? `${schema} by ${attesters.join()}` : `every ${schema}`)
    await onQuery()
    const all = [...seeds.values()]
      .reverse()
      .filter((s) => s.schemaName === schema && (!attesters || attesters.includes(s.attester!)))
    return { items: all.slice(skip, skip + limit), hasMore: all.length > skip + limit }
  },
  getSeeds: async (uids: readonly string[]) => {
    read('getSeeds')
    return new Map(uids.flatMap((u) => (seeds.has(u.toLowerCase()) ? [[u, seeds.get(u.toLowerCase())!] as const] : [])))
  },
  getClaims: async (uids: readonly string[]) => {
    read('claims')
    return new Map(uids.flatMap((u) => (claims.has(u) ? [[u, { identityUid: claims.get(u)! }] as const] : [])))
  },
  claimsByIdentity: async (by: string) => {
    read('claims')
    return [...claims].filter(([, claimer]) => claimer === by).map(([standIn]) => standIn)
  },
}

mock.module('./query', () => ({
  siteQueryBySchema: query.queryBySchema,
  siteGetSeeds: query.getSeeds,
  siteGetClaims: query.getClaims,
  siteClaimsByIdentity: query.claimsByIdentity,
}))

const [A, B, S] = [1, 2, 3]
const [ADMIN, STAFF, ANA, BO, STAND_IN, CLAIMER, SAM] = [11, 12, 13, 14, 15, 16, 17]
const [IN_A, IN_B, IN_NONE, FORGED, IN_S, KEPT] = [21, 22, 23, 24, 25, 26]

const titlesSite = readSiteSettings({
  SITE_ADDRESS: 'words.example.org',
  SITE_SCOPE: 'titles',
  SITE_TITLES: uid(A),
  SITE_HIDDEN: uid(98),
})
const site = (more: Record<string, string> = {}) =>
  readSiteSettings({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network', ...more })
const titles = (more: Record<string, string> = {}) => site({ SITE_SCOPE: 'titles', SITE_TITLES: uid(A), ...more })
const hiding = (...ns: number[]) => ({ SITE_HIDDEN: ns.map(uid).join(', ') })

// `siteScope` and the Reader's lists are made for one site as they load.
mock.module('./siteConfig', () => ({ siteConfig: () => titlesSite }))
const { createSiteScope, pageIndexed, ROUTES, routeAllowed } = await import('./siteScope')
const ownLists = await import('./listings')

const scopeOf = (settings = titles()) => createSiteScope(settings, query as never)
const shown = async (scope: ReturnType<typeof scopeOf>, ...ns: number[]) =>
  Promise.all(ns.map((n) => scope.shows(seeds.get(uid(n))!)))

beforeEach(() => {
  seeds.clear()
  claims.clear()
  down.clear()
  reads = []
  onQuery = async () => {}
  setSystemTime()
  add(A, 'publication', { name: 'Title A', admins: [uid(ADMIN)], staff: [uid(STAFF)] })
  add(B, 'publication', { name: 'Title B' })
  add(S, 'publication', { name: "A stranger's title" }, STRANGER)
  add(ADMIN, 'identity', { displayName: 'Admin' })
  add(STAFF, 'identity', { displayName: 'Staff' })
  add(ANA, 'identity', { displayName: 'Ana' }, STRANGER)
  add(BO, 'identity', { displayName: 'Bo' })
  add(STAND_IN, 'identity', { displayName: 'Jane Doe', keptFor: uid(A) })
  add(CLAIMER, 'identity', { displayName: 'Jane D.' }, STRANGER)
  add(SAM, 'identity', { displayName: 'Sam' }, STRANGER)
  add(IN_A, 'post', { title: 'In A', publication: uid(A), authors: [uid(ANA)] })
  add(IN_B, 'post', { title: 'In B', publication: uid(B), authors: [uid(BO), uid(ANA)] })
  add(IN_NONE, 'post', { title: 'In no title', authors: [uid(BO)] })
  add(FORGED, 'post', { title: 'Says it is in A', publication: uid(A), authors: [uid(SAM)] }, STRANGER)
  add(IN_S, 'post', { title: "A stranger's", publication: uid(S), authors: [uid(ANA)] }, STRANGER)
  add(KEPT, 'post', { title: 'Kept', publication: uid(A), authors: [uid(STAND_IN)] })
  claims.set(uid(STAND_IN), uid(CLAIMER))
})

describe('a titles site', () => {
  test('shows the listed title, not the same wallet’s other one or a stranger’s', async () => {
    expect(await shown(scopeOf(), A, B, S)).toEqual(['yes', 'no', 'no'])
  })

  test('shows a post in a listed title only, and a stranger can’t put one there', async () => {
    expect(await shown(scopeOf(), IN_A, IN_B, IN_NONE, FORGED, IN_S)).toEqual(['yes', 'no', 'no', 'no', 'no'])
  })

  test('shows the people a listed title and its posts name, and who claimed one of them', async () => {
    expect(await shown(scopeOf(), ADMIN, STAFF, ANA, STAND_IN, CLAIMER)).toEqual(Array(5).fill('yes'))
    expect(await shown(scopeOf(), BO, SAM)).toEqual(['no', 'no'])
  })

  // Pages link these names on `showsNamed`'s word, so `/identities/{id}` has to agree.
  test('shows everyone a shown post or title names, whichever listed title names them', async () => {
    const scope = scopeOf(titles({ SITE_TITLES: `${uid(A)},${uid(B)}` }))
    // Bo is named only by a post in title B, and prints on it. The claimer prints for the stand-in.
    expect(await shown(scope, ADMIN, STAFF, ANA, BO, STAND_IN, CLAIMER)).toEqual(Array(6).fill('yes'))
  })

  test('answers for a person named on a page it shows from the hidden ids alone', async () => {
    const scope = scopeOf(titles(hiding(ANA)))
    expect([ANA, BO, CLAIMER].map((n) => scope.showsNamed(seeds.get(uid(n))!))).toEqual([false, true, true])
    expect(reads).toEqual([])
  })

  test('shows a portfolio by a listed title’s wallet', async () => {
    const scope = scopeOf()
    expect(await scope.shows(seed(31, 'portfolio'))).toBe('yes')
    expect(await scope.shows(seed(32, 'portfolio', {}, STRANGER))).toBe('no')
    expect(await scope.shows({ ...seed(33, 'portfolio'), attester: undefined })).toBe('no')
  })

  test('shows no record of a kind it has no rule for', async () => {
    expect(await scopeOf().shows(seed(34, 'unknown'))).toBe('no')
  })

  test('is unsure of a person only a claim could show, while EAS doesn’t answer for claims', async () => {
    down.add('claims')
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    expect(await shown(scopeOf(), CLAIMER, BO, ANA, STAND_IN)).toEqual(['unsure', 'unsure', 'yes', 'yes'])
    warn.mockRestore()
  })

  test('leaves out what is hidden, and the people only a hidden post names', async () => {
    const scope = scopeOf(titles(hiding(IN_A, ADMIN)))
    expect(await shown(scope, IN_A, ADMIN, ANA, STAFF, KEPT)).toEqual(['no', 'no', 'no', 'yes', 'yes'])
  })

  test('titles() is the listed ones that are live titles, in SITE_TITLES order', async () => {
    // Capitals, spaces and a trailing comma, a record that isn't a title, and one that is gone.
    const listed = ` ${uid(S).toUpperCase().replace('0X', '0x')} , ${uid(ANA)}, ${uid(99)}, ${uid(A)},`
    const scope = scopeOf(titles({ SITE_TITLES: listed }))
    expect((await scope.titles()).map((t) => t.seedUid)).toEqual([uid(S), uid(A)])
    seeds.delete(uid(S))
    expect((await scope.titles()).map((t) => t.seedUid)).toEqual([uid(A)])
    expect(await scopeOf(site()).titles()).toEqual([])
  })

  test('with every listed title unpublished shows nothing, and never reads the network instead', async () => {
    const [post, person] = [seeds.get(uid(IN_A))!, seeds.get(uid(ADMIN))!]
    seeds.delete(uid(A))
    const scope = scopeOf()
    expect([await scope.shows(post), await scope.shows(person)]).toEqual(['no', 'no'])
    expect(reads.filter((r) => r.includes('post'))).toEqual([])
  })
})

describe('a network site', () => {
  const everything = [A, B, S, ADMIN, ANA, BO, SAM, IN_A, IN_B, IN_NONE, FORGED, IN_S]

  test('shows everything, and permapress.xyz reads nothing to say so', async () => {
    for (const settings of [PERMAPRESS_SITE, site()]) {
      const scope = scopeOf(settings)
      expect(await shown(scope, ...everything)).toEqual(everything.map(() => 'yes'))
      const all = [...seeds.values()]
      expect(await scope.keep(all)).toEqual(all)
    }
    expect(reads).toEqual([])
  })

  test('leaves out a hidden post, a hidden person, and a hidden title with its posts', async () => {
    const scope = scopeOf(site(hiding(IN_NONE, ANA, B)))
    expect(await shown(scope, IN_NONE, ANA, B, IN_B)).toEqual(['no', 'no', 'no', 'no'])
    // A hidden person's post stays, and so does everything else.
    expect(await shown(scope, IN_A, IN_S, A, S, BO)).toEqual(Array(5).fill('yes'))
  })

  test('a post that only says it is in a hidden title isn’t hidden with it', async () => {
    expect(await shown(scopeOf(site(hiding(A))), IN_A, FORGED)).toEqual(['no', 'yes'])
  })

  test('a hidden title’s posts stay hidden once the title is unpublished', async () => {
    seeds.delete(uid(B))
    expect(await shown(scopeOf(site(hiding(B))), IN_B, IN_A)).toEqual(['no', 'yes'])
  })
})

describe('what is remembered', () => {
  const headReads = () => reads.filter((r) => r.startsWith('post by')).length

  test('a post is up at once, whatever was remembered before it', async () => {
    const scope = scopeOf()
    await shown(scope, ANA)
    expect(await scope.shows(add(40, 'post', { title: 'New', publication: uid(A), authors: [uid(BO)] }))).toBe('yes')
  })

  test('the people are read once in 15 seconds', async () => {
    setSystemTime(new Date(1_000_000))
    const scope = scopeOf()
    expect(await shown(scope, ANA, STAFF)).toEqual(['yes', 'yes'])
    add(40, 'post', { title: 'New', publication: uid(A), authors: [uid(BO)] })
    setSystemTime(new Date(1_014_000))
    expect(await shown(scope, BO)).toEqual(['no'])
    expect(headReads()).toBe(1)
    setSystemTime(new Date(1_015_000))
    expect(await shown(scope, BO)).toEqual(['yes'])
    expect(headReads()).toBe(2)
  })

  test('requests that arrive during the read wait for it, however long it takes', async () => {
    setSystemTime(new Date(1_000_000))
    let finish = () => {}
    const held = new Promise<void>((resolve) => (finish = resolve))
    onQuery = () => held
    const scope = scopeOf()
    const first = shown(scope, ANA)
    await Bun.sleep(0)
    setSystemTime(new Date(1_060_000))
    const second = shown(scope, STAFF)
    await Bun.sleep(0)
    finish()
    expect([await first, await second]).toEqual([['yes'], ['yes']])
    expect(headReads()).toBe(1)
  })

  test('a failed read rejects and isn’t kept', async () => {
    const scope = scopeOf()
    for (const failing of [`post by ${OWNER}`, 'getSeeds']) {
      down.add(failing)
      await expect(shown(scope, ANA)).rejects.toThrow('did not answer')
      down.clear()
    }
    expect(await shown(scope, ANA)).toEqual(['yes'])
  })

  test('a post whose title can’t be read is an error, not a miss', async () => {
    down.add('getSeeds')
    await expect(shown(scopeOf(), IN_A)).rejects.toThrow('did not answer')
    await expect(shown(scopeOf(site(hiding(B))), IN_B)).rejects.toThrow('did not answer')
  })
})

describe('keep', () => {
  test('keeps the order, and judges a whole list from one read of the titles', async () => {
    const posts = [IN_B, KEPT, FORGED, IN_A].map((n) => seeds.get(uid(n))!)
    expect((await scopeOf().keep(posts)).map((s) => s.seedUid)).toEqual([uid(KEPT), uid(IN_A)])
    expect(reads).toEqual(['getSeeds'])
  })

  test('rejects rather than dropping someone it is unsure of', async () => {
    down.add('claims')
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    await expect(scopeOf().keep([seeds.get(uid(ANA))!, seeds.get(uid(CLAIMER))!])).rejects.toThrow('EAS did not answer')
    warn.mockRestore()
  })
})

describe('hides', () => {
  const hidden = async (settings: ReturnType<typeof site>, ...ns: number[]) =>
    [...(await scopeOf(settings).hides(ns.map((n) => seeds.get(uid(n))!)))].map((u) => Number(BigInt(u)))

  test('names the hidden ids and a hidden title’s posts, and nothing that is only not listed', async () => {
    const all = [A, B, IN_A, IN_B, IN_NONE, FORGED, IN_S]
    for (const settings of [site(hiding(B, IN_NONE)), titles(hiding(B, IN_NONE))]) {
      expect(await hidden(settings, ...all)).toEqual([B, IN_B, IN_NONE])
    }
    expect(await hidden(titles(), ...all)).toEqual([])
    expect(await hidden(site(hiding(A)), IN_A, FORGED)).toEqual([IN_A])
  })

  test('reads nothing when nothing is hidden, and rejects when it can’t tell', async () => {
    reads = []
    expect(await hidden(PERMAPRESS_SITE, A, IN_A)).toEqual([])
    expect(reads).toEqual([])
    down.add('getSeeds')
    await expect(hidden(titles(hiding(B)), IN_B)).rejects.toThrow('did not answer')
  })
})

describe('a portfolio’s clips', () => {
  const PORTFOLIO = 50
  const SECTION = 51
  const clip = (n: number, post: number) =>
    add(n, 'clip', {
      kind: 'post',
      title: `Clip of ${post}`,
      url: `https://permapress.xyz/posts/x-${uid(post).slice(2, 10)}`,
      post: uid(post),
    })
  const listing = async (settings: ReturnType<typeof site>) => {
    const scope = scopeOf(settings)
    const lists = createListings(query as never, {
      titles: settings.scope === 'titles' ? scope.titles : undefined,
      keep: scope.keep,
      hides: scope.hides,
    })
    return lists.portfolioListing(seeds.get(uid(PORTFOLIO))!)
  }
  const drawn = (list: { title: string; post: { title: string; href: string | null } | null }[]) =>
    list.map((c) => [c.title, c.post?.title ?? null, c.post?.href ?? null])

  beforeEach(() => {
    clip(61, IN_A)
    clip(62, IN_B)
    clip(63, IN_NONE)
    // Another wallet's post: the clip stands on its own words.
    clip(64, IN_S)
    add(SECTION, 'portfolio_section', { name: 'Work', order: 'manual', clips: [61, 62, 63, 64].map(uid) })
    add(PORTFOLIO, 'portfolio', { name: 'Mine', sections: [uid(SECTION)], featured: [62, 61].map(uid) })
  })

  const inA = ['Clip of 21', 'In A', '/title-a-00000000/in-a-00000000']

  test('one that pins an unlisted post keeps the words and has no link', async () => {
    const { sections, featured, hiddenClips } = await listing(titles())
    expect(drawn(sections[0]!.clips)).toEqual([
      inA,
      ['Clip of 22', 'In B', null],
      ['Clip of 23', 'In no title', null],
      ['Clip of 25', null, null],
    ])
    expect(featured).toHaveLength(2)
    expect(hiddenClips).toEqual([])
  })

  test('one that pins a hidden post, or a post in a hidden title, is left out whole', async () => {
    for (const settings of [titles(hiding(B, IN_NONE, IN_S)), site(hiding(B, IN_NONE, IN_S))]) {
      const list = await listing(settings)
      expect(drawn(list.sections[0]!.clips)).toEqual([inA])
      expect(drawn(list.featured)).toEqual([inA])
      expect([...list.hiddenClips].sort()).toEqual([62, 63, 64].map(uid))
      expect(JSON.stringify([list.sections, list.featured])).not.toMatch(/Clip of 2[235]|In B|In no title/)
    }
  })

  test('one that pins a hidden post since unpublished is still left out', async () => {
    seeds.delete(uid(IN_NONE))
    expect((await listing(site(hiding(IN_NONE)))).hiddenClips).toEqual([uid(63)])
  })

  test('a hidden title that can’t be read rejects', async () => {
    // The read fails only for the hidden title.
    const scope = createSiteScope(site(hiding(B)), {
      ...query,
      getSeeds: async (uids: readonly string[]) => {
        if (uids.includes(uid(B))) throw new Error('title did not answer')
        return query.getSeeds(uids)
      },
    } as never)
    const lists = createListings(query as never, { keep: scope.keep, hides: scope.hides })
    await expect(lists.portfolioListing(seeds.get(uid(PORTFOLIO))!)).rejects.toThrow('title did not answer')
  })

  test('the Reader’s own listing asks the site’s scope', async () => {
    // `titlesSite` hides 98.
    add(98, 'post', { title: 'Hidden' })
    clip(65, 98)
    const portfolio = add(PORTFOLIO, 'portfolio', { featured: [65, 62, 61].map(uid) })
    expect(drawn((await ownLists.portfolioListing(portfolio)).featured)).toEqual([['Clip of 22', 'In B', null], inA])
  })
})

describe('the lists', () => {
  const ids = (list: { seedUid: string }[]) => list.map((s) => Number(BigInt(s.seedUid)))

  test('the Reader’s own lists hold only what the site shows', async () => {
    expect(ids(await ownLists.allPosts())).toEqual([KEPT, IN_A])
    expect(ids(await ownLists.allPublications())).toEqual([A])
    expect(ids(await ownLists.allIdentities()).sort()).toEqual([ADMIN, STAFF, ANA, STAND_IN])
    expect([...(await ownLists.publicationsByUid()).keys()]).toEqual([uid(A)])
    expect((await ownLists.postDirectory()).map((c) => c.href)).toEqual([
      '/title-a-00000000/kept-00000000',
      '/title-a-00000000/in-a-00000000',
    ])
    expect(ids((await ownLists.publicationDirectory()).map((r) => r.seed))).toEqual([A])
    // The claimed stand-in's row is its claimer's.
    expect(ids((await ownLists.identityDirectory()).rows.map((r) => r.seed))).toEqual([CLAIMER, ANA])
    expect(ids((await ownLists.postsForIdentity(uid(ANA))).posts)).toEqual([IN_A])
    expect(ids((await ownLists.postsForIdentity(uid(CLAIMER))).posts)).toEqual([KEPT])
    expect(ids(await ownLists.postsForPublication(seeds.get(uid(A))!))).toEqual([KEPT, IN_A])
    // Not reachable by a route, and still nothing.
    expect(await ownLists.postsForPublication(seeds.get(uid(B))!)).toEqual([])
    // No list read the whole network.
    expect(reads.filter((r) => r.startsWith('every'))).toEqual([])
  })

  test('permapress.xyz’s lists make the reads and hold the records they did with no scope', async () => {
    add(61, 'clip', { kind: 'post', post: uid(IN_B) })
    const portfolio = add(50, 'portfolio', { name: 'Mine', featured: [uid(61)] })
    const run = async (scope?: Parameters<typeof createListings>[1]) => {
      reads = []
      const lists = createListings(query as never, scope)
      const held = [
        await lists.postDirectory(),
        await lists.publicationDirectory(),
        await lists.identityDirectory(),
        await lists.allPosts(),
        await lists.allIdentities(),
        await lists.postsForIdentity(uid(ANA)),
        await lists.postsForPublication(seeds.get(uid(A))!),
        await lists.portfolioListing(portfolio),
      ]
      return { held, reads }
    }
    const { keep, hides } = scopeOf(PERMAPRESS_SITE)
    expect(await run({ keep, hides })).toEqual(await run())
  })
})

describe('routes', () => {
  const PAGES = join(import.meta.dir, '../pages')

  /** Astro's `routePattern` for a page file. */
  const patternOf = (file: string) =>
    `/${file.replace(/\.(astro|ts)$/, '').replace(/(^|\/)index$/, '')}`

  /** Routes the Node build adds itself (`own-server.mjs`), by the file under `src` each renders. */
  const ADDED = { '/health': 'server/health.ts' }

  test('every page has a kind, and every kind a page', () => {
    const files = (readdirSync(PAGES, { recursive: true }) as string[]).filter((f) => /\.\w+$/.test(f))
    expect(files.length).toBeGreaterThan(15)
    for (const file of Object.values(ADDED)) expect(existsSync(join(PAGES, '..', file))).toBe(true)
    expect(Object.keys(ROUTES).sort()).toEqual([...files.map(patternOf), ...Object.keys(ADDED)].sort())
  })

  test('each scope answers its own addresses', () => {
    const records = [
      '/[pub]',
      '/[pub]/[post]',
      '/[pub]/[post]/v/[version]/[...view]',
      '/posts/[post]',
      '/posts/[post]/v/[version]/[...view]',
      '/posts/live',
      '/identities/[id]',
      '/portfolios/[id]',
      '/og/[theme]/[kind]/[segment]/[version].png',
    ]
    const always = ['/500', '/', '/404', '/media/[tx]', '/og/site.png', '/branding/[file]', '/health']
    const directories = ['/network', '/read', '/posts', '/publications', '/identities']
    const handle = '/@[handle]'
    const allowed = (settings: Parameters<typeof routeAllowed>[0]) =>
      Object.keys(ROUTES).filter((pattern) => routeAllowed(settings, pattern)).sort()

    expect(allowed(titles())).toEqual([...records, ...always].sort())
    expect(allowed(site())).toEqual([...records, ...always, ...directories].sort())
    expect(allowed(PERMAPRESS_SITE)).toEqual([...records, ...always, ...directories, handle].sort())
  })

  test('a route nobody has given a kind is not answered, whatever its name', () => {
    for (const settings of [titles(), site(), PERMAPRESS_SITE]) {
      for (const pattern of ['/drafts', '/_image', '/constructor', '/toString', 'toString', '']) {
        expect(routeAllowed(settings, pattern)).toBe(false)
      }
    }
  })
})

describe('a network site that lists the titles to index (0362)', () => {
  const ONE = `0x${'ab'.repeat(32)}`
  const listing = () => site({ SITE_INDEX: ONE })

  test('those titles and their posts are indexed, in either case of the ID', () => {
    for (const kind of ['title', 'post'] as const) {
      expect(pageIndexed(listing(), kind, ONE)).toBe(true)
      expect(pageIndexed(listing(), kind, ONE.toUpperCase().replace('0X', '0x'))).toBe(true)
    }
  })

  test('no other title is, nor a post in none', () => {
    for (const kind of ['title', 'post'] as const) {
      for (const titleUid of [uid(1), null, undefined]) expect(pageIndexed(listing(), kind, titleUid)).toBe(false)
    }
  })

  test('nor is any other page', () => {
    for (const kind of ['person', 'portfolio', 'list', 'missing'] as const) {
      expect(pageIndexed(listing(), kind)).toBe(false)
    }
  })
})
