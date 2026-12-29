// The resolvers over fixtures: one finder, and a canonical check against imprint's paths (P3-07),
// and a host post's home decided by imprint's rule with the schema check (P3-09). Then what they
// answer on a site that shows some of the network (0357).
import { beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { PERMAPRESS_SITE, readSiteSettings } from '../../site-settings.mjs'
import { bodyUnreadCacheHeaders, missCacheHeaders, negativeCacheHeaders, personMissCacheHeaders } from './cacheHeaders'
import type { SeedRecord } from './query'
import type { SiteScope } from './siteScope'

const OWNER = '0x1111111111111111111111111111111111111111'
const OTHER = '0x2222222222222222222222222222222222222222'
const uid = (prefix: string, n: number) => `0x${prefix}${n.toString(16).padStart(64 - prefix.length, '0')}`

const seeds = new Map<string, SeedRecord>()
const revoked = new Set<string>()
/** Seeds `getSeed` reads but the indexer doesn't list yet, as in the seconds after a Publish. */
const unlisted = new Set<string>()
const reads: { uid: string; cache?: boolean }[] = []
/** Live claims: stand-in uid → claiming identity uid, both lowercase (0293). */
const claims = new Map<string, string>()
let claimsFail = false
const add = (seed: SeedRecord) => (seeds.set(seed.seedUid.toLowerCase(), seed), seed)
const seed = (seedUid: string, schemaName: string, data: Record<string, unknown>, attester = OWNER): SeedRecord =>
  ({ seedUid, schemaName, attester, timeCreated: 0, data }) as SeedRecord

const query = {
  siteQueryBySchema: async (
    schema: string,
    { uidPrefix = '', attesters }: { uidPrefix?: string; attesters?: readonly string[] },
  ) => ({
    items: [...seeds.values()].filter(
      (s) =>
        s.schemaName === schema &&
        !unlisted.has(s.seedUid.toLowerCase()) &&
        s.seedUid.toLowerCase().startsWith(`0x${uidPrefix.toLowerCase()}`) &&
        (!attesters || attesters.includes(s.attester!)),
    ),
  }),
  siteGetSeed: async (u: string, options?: { cache?: boolean }) => {
    reads.push({ uid: u, cache: options?.cache })
    if (revoked.has(u.toLowerCase())) return null
    return seeds.get(u.toLowerCase()) ?? null
  },
  siteGetSeeds: async (uids: string[]) =>
    new Map(uids.flatMap((u) => (seeds.has(u.toLowerCase()) ? [[u, seeds.get(u.toLowerCase())!]] : []))),
  siteGetClaims: async (uids: string[]) => {
    if (claimsFail) throw new Error('EAS did not answer')
    return new Map(uids.flatMap((u) => (claims.has(u.toLowerCase()) ? [[u, { identityUid: claims.get(u.toLowerCase())! }]] : [])))
  },
  siteClaimsByIdentity: async (uid: string) => {
    if (claimsFail) throw new Error('EAS did not answer')
    return [...claims].filter(([, by]) => by === uid.toLowerCase()).map(([standIn]) => standIn)
  },
}
mock.module('./query', () => query)

const { createSiteScope } = await import('./siteScope')
const scopeOf = (settings = PERMAPRESS_SITE) =>
  createSiteScope(settings, {
    queryBySchema: query.siteQueryBySchema,
    getSeeds: query.siteGetSeeds,
    getClaims: query.siteGetClaims,
    claimsByIdentity: query.siteClaimsByIdentity,
  } as never)
/** The site the resolvers answer for: permapress.xyz unless a test says otherwise. */
let scope: SiteScope = scopeOf()
mock.module('./siteScope', () => ({
  siteScope: { shows: (s: SeedRecord) => scope.shows(s), hides: (s: SeedRecord[]) => scope.hides(s) },
}))

const {
  resolveSlugTrunc,
  resolveIdentitySegment,
  resolvePostUnderPublication,
  resolveHostPost,
  identityKeeper,
  resolvePostLocation,
  postAuthors,
  postBodyUnread,
} = await import('./resolve')

const ledger = uid('aaaaaaaa', 1)
const twin = uid('aaaaaaaa', 2)
const ana = uid('cccccccc', 1)
let pub: SeedRecord

beforeEach(() => {
  seeds.clear()
  revoked.clear()
  unlisted.clear()
  claims.clear()
  claimsFail = false
  scope = scopeOf()
  reads.length = 0
  pub = add(seed(ledger, 'publication', { name: 'The Ledger' }))
  add(seed(ana, 'identity', { display_name: 'Ana Ruiz' }))
})

describe('resolveSlugTrunc', () => {
  test('the canonical segment is ok; another slug redirects to it', async () => {
    expect(await resolveSlugTrunc('publication', 'the-ledger-aaaaaaaa')).toEqual({ status: 'ok', seed: pub })
    expect(await resolveSlugTrunc('publication', ' The-Ledger-AAAAAAAA')).toEqual({ status: 'ok', seed: pub })
    expect(await resolveSlugTrunc('publication', 'old-name-aaaaaaaa')).toEqual({
      status: 'redirect',
      location: '/the-ledger-aaaaaaaa',
      seed: pub,
    })
  })

  test('two seeds share a trunc: the slug picks one, and no match is a miss', async () => {
    const other = add(seed(twin, 'publication', { name: 'Salt Line' }))
    expect(await resolveSlugTrunc('publication', 'salt-line-aaaaaaaa')).toEqual({ status: 'ok', seed: other })
    expect(await resolveSlugTrunc('publication', 'nope-aaaaaaaa')).toEqual({ status: 'not_found' })
  })

  test('revoked, unknown or unparseable is a miss', async () => {
    revoked.add(ledger)
    expect(await resolveSlugTrunc('publication', 'the-ledger-aaaaaaaa')).toEqual({ status: 'not_found' })
    expect(await resolveSlugTrunc('publication', 'the-ledger-bbbbbbbb')).toEqual({ status: 'not_found' })
    expect(await resolveSlugTrunc('publication', 'ledger')).toEqual({ status: 'not_found' })
  })

  test('an identity slugs its display_name, as identityPath does, and its full uid is an alias', async () => {
    expect(await resolveIdentitySegment('ana-ruiz-cccccccc')).toMatchObject({ status: 'ok' })
    expect(await resolveIdentitySegment(ana)).toMatchObject({ status: 'ok' })
    expect(await resolveIdentitySegment(ana.slice(2))).toEqual({ status: 'not_found' })
  })
})

describe('posts', () => {
  const postUid = uid('dddddddd', 1)

  test('under a title: in it is ok, a stale slug redirects, empty goes home, another title 404s', async () => {
    const post = add(seed(postUid, 'post', { title: 'Tender', publication: ledger, authors: [ana] }))
    expect(await resolvePostUnderPublication(pub, 'tender-dddddddd')).toEqual({ status: 'ok', seed: post })
    expect(await resolvePostUnderPublication(pub, 'old-dddddddd')).toMatchObject({
      status: 'redirect',
      location: '/the-ledger-aaaaaaaa/tender-dddddddd',
    })
    add(seed(postUid, 'post', { title: 'Tender' }))
    expect(await resolvePostUnderPublication(pub, 'tender-dddddddd')).toEqual({
      status: 'redirect',
      location: '/posts/tender-dddddddd',
    })
    add(seed(postUid, 'post', { title: 'Tender', publication: twin }))
    expect(await resolvePostUnderPublication(pub, 'tender-dddddddd')).toEqual({ status: 'not_found' })
    add(seed(postUid, 'post', { title: 'Tender', publication: ledger }, OTHER))
    expect(await resolvePostUnderPublication(pub, 'tender-dddddddd')).toEqual({ status: 'not_found' })
  })

  test('/posts: a post in its own title redirects there; a claim, or a pointer at another schema, stays', async () => {
    add(seed(postUid, 'post', { title: 'Tender', publication: ledger }))
    expect(await resolveHostPost('tender-dddddddd')).toEqual({
      status: 'redirect',
      location: '/the-ledger-aaaaaaaa/tender-dddddddd',
    })
    const claim = add(seed(postUid, 'post', { title: 'Tender', publication: ledger }, OTHER))
    expect(await resolveHostPost('tender-dddddddd')).toEqual({ status: 'ok', seed: claim })
    const atIdentity = add(seed(postUid, 'post', { title: 'Tender', publication: ana }))
    expect(await resolveHostPost('tender-dddddddd')).toEqual({ status: 'ok', seed: atIdentity })
    expect(await resolveHostPost('old-dddddddd')).toMatchObject({ status: 'redirect', location: '/posts/tender-dddddddd' })
  })

  test('a body left as its gateway URL is served as it is, from one cached read', async () => {
    // Query 0.8.2 reads an unread body again on its next read (seed-query-caches-unread-bodies).
    const link = 'https://arweave.net/raw/fsakCmbr4W6ypwvwyxYUfYF8FOi1kMW1h3azz25t7Gg'
    const unread = add(seed(postUid, 'post', { title: 'Tender', html: link }))
    expect(postBodyUnread(unread)).toBe(true)
    expect(await resolveHostPost('tender-dddddddd')).toEqual({ status: 'ok', seed: unread })
    expect(reads.filter((r) => r.uid === postUid).map((r) => r.cache)).toEqual([undefined])
    expect(postBodyUnread(seed(postUid, 'post', { title: 'Tender', html: '<p>Tender</p>' }))).toBe(false)
  })

  test('a link inside a body, or a link with a path after the id, is not an unread body', () => {
    const inBody = '<p><a href="https://arweave.net/raw/fsakCmbr4W6ypwvwyxYUfYF8FOi1kMW1h3azz25t7Gg">x</a></p>'
    expect(postBodyUnread(seed(postUid, 'post', { html: inBody }))).toBe(false)
    expect(postBodyUnread(seed(postUid, 'post', { html: 'https://arweave.net/fsakCmbr4W6ypwvwyxYUfYF8FOi1kMW1h3azz25t7Gg/index.html' }))).toBe(false)
    expect(postBodyUnread(seed(postUid, 'post', {}))).toBe(false)
  })

  test('resolvePostLocation names the page the post routes serve, and nothing before they can', async () => {
    add(seed(postUid, 'post', { title: 'Tender', publication: ledger }))
    expect(await resolvePostLocation(postUid)).toBe('/the-ledger-aaaaaaaa/tender-dddddddd')
    expect(await resolvePostLocation(postUid.toUpperCase().replace('0X', '0x'))).toBe('/the-ledger-aaaaaaaa/tender-dddddddd')

    // Its title isn't listed yet: the title's route would 404, so there is no page.
    unlisted.add(ledger)
    expect(await resolvePostLocation(postUid)).toBeNull()
    unlisted.clear()

    // The post isn't listed yet, or is revoked: its routes 404.
    unlisted.add(postUid)
    expect(await resolvePostLocation(postUid)).toBeNull()
    unlisted.clear()
    revoked.add(postUid)
    expect(await resolvePostLocation(postUid)).toBeNull()
    revoked.clear()

    // A claim on a title is a host post; another post sharing the trunc doesn't stand in for it.
    add(seed(postUid, 'post', { title: 'Tender', publication: ledger }, OTHER))
    expect(await resolvePostLocation(postUid)).toBe('/posts/tender-dddddddd')
    add(seed(uid('dddddddd', 2), 'post', { title: 'Other' }))
    expect(await resolvePostLocation(uid('dddddddd', 3))).toBeNull()
  })

  test('postAuthors reads the authors in order', async () => {
    const post = add(seed(postUid, 'post', { title: 'Tender', authors: [ana, uid('ffffffff', 9)] }))
    expect((await postAuthors(post)).authors.map((a) => a.seedUid)).toEqual([ana])
  })

  test('postAuthors names the title keeping a stand-in, only when one attester made both', async () => {
    const title = add(seed(uid('dddddddd', 7), 'publication', { name: 'Saltline Press' }))
    const kept = add(seed(uid('eeeeeeee', 7), 'identity', { name: 'Jane Doe', keptFor: title.seedUid }))
    const forged = add(
      seed(uid('eeeeeeee', 8), 'identity', { name: 'Not Jane', keptFor: title.seedUid }, '0x00000000000000000000000000000000000000ff'),
    )
    const post = add(seed(postUid, 'post', { authors: [kept.seedUid, forged.seedUid, ana] }))
    const { authors } = await postAuthors(post)
    expect(authors.map((a) => a.keptBy?.seedUid ?? null)).toEqual([title.seedUid, null, null])
  })

  test('identityKeeper reads the keeping title, or null', async () => {
    const title = add(seed(uid('dddddddd', 6), 'publication', { name: 'Saltline Press' }))
    const kept = add(seed(uid('eeeeeeee', 6), 'identity', { keptFor: title.seedUid }))
    expect((await identityKeeper(kept))?.seedUid).toBe(title.seedUid)
    expect(await identityKeeper(add(seed(uid('eeeeeeee', 5), 'identity', {})))).toBeNull()
  })
})

describe('claims (0293, 0348)', () => {
  const standInUid = uid('eeeeeeee', 3)
  const janeUid = uid('99999999', 1)
  const postUid = uid('dddddddd', 1)
  let standIn: SeedRecord
  let post: SeedRecord

  beforeEach(() => {
    standIn = add(seed(standInUid, 'identity', { displayName: 'Jane Doe', keptFor: ledger }))
    add(seed(janeUid, 'identity', { displayName: 'Jane D.' }, OTHER))
    post = add(seed(postUid, 'post', { title: 'Tender', authors: [standInUid] }))
  })

  test("a claimed stand-in's byline is the claiming identity, with no kept by line", async () => {
    claims.set(standInUid, janeUid)
    const { authors, claimsUnread } = await postAuthors(post)
    expect(authors.map((a) => [a.seedUid, a.keptBy])).toEqual([[janeUid, null]])
    expect(claimsUnread).toBe(false)
  })

  test('a post naming both prints the person once', async () => {
    claims.set(standInUid, janeUid)
    const both = add(seed(postUid, 'post', { title: 'Tender', authors: [standInUid, ana, janeUid] }))
    expect((await postAuthors(both)).authors.map((a) => a.seedUid)).toEqual([janeUid, ana])
  })

  test("a claimed stand-in's address redirects, by slug and by full uid", async () => {
    claims.set(standInUid, janeUid)
    for (const segment of ['jane-doe-eeeeeeee', 'old-name-eeeeeeee', standInUid]) {
      expect(await resolveIdentitySegment(segment)).toMatchObject({
        status: 'redirect',
        location: '/identities/jane-d-99999999',
        seed: { seedUid: janeUid },
      })
    }
    // The claimer's own address is untouched.
    expect(await resolveIdentitySegment('jane-d-99999999')).toMatchObject({ status: 'ok', claimsUnread: false })
  })

  test('a failed claim read prints the stand-in and says the claims are unread', async () => {
    claims.set(standInUid, janeUid)
    claimsFail = true
    const { authors, claimsUnread } = await postAuthors(post)
    expect(authors.map((a) => [a.seedUid, a.keptBy?.seedUid])).toEqual([[standInUid, ledger]])
    expect(claimsUnread).toBe(true)
    expect(await resolveIdentitySegment('jane-doe-eeeeeeee')).toEqual({ status: 'ok', seed: standIn, claimsUnread: true })
  })

  test("once the claim ends the stand-in's page is back", async () => {
    const resolved = await resolveIdentitySegment('jane-doe-eeeeeeee')
    expect(resolved).toEqual({ status: 'ok', seed: standIn, claimsUnread: false })
    expect((await identityKeeper(standIn))?.seedUid).toBe(ledger)
    expect((await postAuthors(post)).authors.map((a) => a.keptBy?.seedUid)).toEqual([ledger])
  })
})

describe('a site that shows some of the network (0357)', () => {
  const NOT_FOUND = { status: 'not_found' as const }
  const settings = (more: Record<string, string>) =>
    readSiteSettings({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network', ...more })
  const onlyLedger = () => scopeOf(settings({ SITE_SCOPE: 'titles', SITE_TITLES: ledger }))
  const hiding = (...uids: string[]) => scopeOf(settings({ SITE_HIDDEN: uids.join() }))

  const salt = uid('bbbbbbbb', 1)
  const bo = uid('cccccc22', 1)
  const jane = uid('cccccc33', 1)
  const janeD = uid('cccccc44', 1)
  const inLedger = uid('dddddd11', 1)
  const inSalt = uid('dddddd22', 1)
  const hosted = uid('dddddd33', 1)
  const work = uid('ffffff11', 1)
  const strangersWork = uid('ffffff22', 1)

  beforeEach(() => {
    add(seed(salt, 'publication', { name: 'Salt Line' }))
    add(seed(bo, 'identity', { displayName: 'Bo' }))
    add(seed(jane, 'identity', { displayName: 'Jane Doe', keptFor: ledger }))
    add(seed(janeD, 'identity', { displayName: 'Jane D.' }, OTHER))
    add(seed(inLedger, 'post', { title: 'In Ledger', publication: ledger, authors: [ana, jane] }))
    add(seed(inSalt, 'post', { title: 'In Salt', publication: salt, authors: [bo] }))
    add(seed(hosted, 'post', { title: 'Hosted', authors: [bo] }))
    add(seed(work, 'portfolio', { name: 'Work' }))
    add(seed(strangersWork, 'portfolio', { name: 'Work' }, OTHER))
  })

  test('with titles, every kind of record it shows is found', async () => {
    scope = onlyLedger()
    expect(await resolveSlugTrunc('publication', 'the-ledger-aaaaaaaa')).toMatchObject({ status: 'ok' })
    expect(await resolvePostUnderPublication(pub, 'in-ledger-dddddd11')).toMatchObject({ status: 'ok' })
    expect(await resolveHostPost('in-ledger-dddddd11')).toMatchObject({
      status: 'redirect',
      location: '/the-ledger-aaaaaaaa/in-ledger-dddddd11',
    })
    expect(await resolvePostLocation(inLedger)).toBe('/the-ledger-aaaaaaaa/in-ledger-dddddd11')
    expect(await resolveIdentitySegment('ana-ruiz-cccccccc')).toMatchObject({ status: 'ok' })
    expect(await resolveIdentitySegment(ana)).toMatchObject({ status: 'ok' })
    expect(await resolveSlugTrunc('portfolio', 'work-ffffff11')).toMatchObject({ status: 'ok' })
  })

  test('with titles, one it does not show is a miss at its own address and at one that would redirect', async () => {
    scope = onlyLedger()
    for (const slug of ['salt-line', 'old-name']) {
      expect(await resolveSlugTrunc('publication', `${slug}-bbbbbbbb`)).toEqual(NOT_FOUND)
    }
    for (const slug of ['in-salt', 'old-name']) {
      expect(await resolveHostPost(`${slug}-dddddd22`)).toEqual(NOT_FOUND)
      expect(await resolvePostUnderPublication(pub, `${slug}-dddddd22`)).toEqual(NOT_FOUND)
    }
    // A post in no title: its page, and the redirect to it from under a title.
    expect(await resolveHostPost('hosted-dddddd33')).toEqual(NOT_FOUND)
    expect(await resolvePostUnderPublication(pub, 'hosted-dddddd33')).toEqual(NOT_FOUND)
    for (const segment of ['bo-cccccc22', 'old-name-cccccc22', bo]) {
      expect(await resolveIdentitySegment(segment)).toEqual(NOT_FOUND)
    }
    for (const slug of ['work', 'old-name']) {
      expect(await resolveSlugTrunc('portfolio', `${slug}-ffffff22`)).toEqual(NOT_FOUND)
    }
    expect(await resolvePostLocation(inSalt)).toBeNull()
    expect(await resolvePostLocation(hosted)).toBeNull()
  })

  test('a hidden record is a miss, and a hidden title takes its posts with it', async () => {
    scope = hiding(salt, hosted, ana, work)
    expect(await resolveSlugTrunc('publication', 'salt-line-bbbbbbbb')).toEqual(NOT_FOUND)
    expect(await resolveHostPost('in-salt-dddddd22')).toEqual(NOT_FOUND)
    expect(await resolvePostLocation(inSalt)).toBeNull()
    expect(await resolveHostPost('hosted-dddddd33')).toEqual(NOT_FOUND)
    expect(await resolveIdentitySegment(ana)).toEqual(NOT_FOUND)
    expect(await resolveIdentitySegment('ana-ruiz-cccccccc')).toEqual(NOT_FOUND)
    expect(await resolveSlugTrunc('portfolio', 'work-ffffff11')).toEqual(NOT_FOUND)
    // Their neighbours stay, a hidden person's post among them.
    expect(await resolvePostUnderPublication(pub, 'in-ledger-dddddd11')).toMatchObject({ status: 'ok' })
    expect(await resolveIdentitySegment(bo)).toMatchObject({ status: 'ok' })
  })

  test("a claimed stand-in's address never names a claimer the site hides, nor answers for a hidden stand-in", async () => {
    claims.set(jane, janeD)
    scope = onlyLedger()
    expect(await resolveIdentitySegment('jane-doe-cccccc33')).toMatchObject({
      status: 'redirect',
      location: '/identities/jane-d-cccccc44',
    })
    expect(await resolveIdentitySegment('jane-d-cccccc44')).toMatchObject({ status: 'ok' })
    for (const hidden of [janeD, jane]) {
      scope = hiding(hidden)
      expect(await resolveIdentitySegment('jane-doe-cccccc33')).toEqual(NOT_FOUND)
      expect(await resolveIdentitySegment(jane)).toEqual(NOT_FOUND)
    }
  })

  test("a hidden title's name is on no byline it keeps; an unlisted one's is", async () => {
    const tender = seeds.get(inLedger)!
    const keptBy = async () => [
      (await identityKeeper(seeds.get(jane)!))?.seedUid ?? null,
      (await postAuthors(tender)).authors.map((a) => a.keptBy?.seedUid ?? null),
    ]
    expect(await keptBy()).toEqual([ledger, [null, ledger]])
    scope = scopeOf(settings({ SITE_SCOPE: 'titles', SITE_TITLES: salt }))
    expect(await keptBy()).toEqual([ledger, [null, ledger]])
    for (const site of [hiding(ledger), scopeOf(settings({ SITE_SCOPE: 'titles', SITE_TITLES: salt, SITE_HIDDEN: ledger }))]) {
      scope = site
      expect(await keptBy()).toEqual([null, [null, null]])
    }
    // The claim on such a stand-in still stands.
    claims.set(jane, janeD)
    expect((await postAuthors(tender)).authors.map((a) => a.seedUid)).toEqual([ana, janeD])
  })

  test("a person's miss is held for seconds on a titles site, and as before elsewhere", () => {
    const titlesSite = settings({ SITE_SCOPE: 'titles', SITE_TITLES: ledger })
    expect(personMissCacheHeaders(titlesSite, {})).toEqual({ 'Cache-Control': 'public, s-maxage=15' })
    for (const site of [PERMAPRESS_SITE, settings({})]) {
      expect(personMissCacheHeaders(site, {})).toEqual(negativeCacheHeaders())
      expect(personMissCacheHeaders(site, { unsure: true })).toEqual(bodyUnreadCacheHeaders())
    }
  })

  test("a record made to share an address can't take it from one the site shows", async () => {
    // The same eight characters and the same slug, listed first.
    const listed = [...seeds.values()]
    seeds.clear()
    add(seed(twin, 'publication', { name: 'The Ledger' }, OTHER))
    for (const s of listed) add(s)
    expect(await resolveSlugTrunc('publication', 'the-ledger-aaaaaaaa')).toMatchObject({ seed: { seedUid: twin } })
    for (const site of [onlyLedger(), hiding(twin)]) {
      scope = site
      expect(await resolveSlugTrunc('publication', 'the-ledger-aaaaaaaa')).toEqual({ status: 'ok', seed: pub })
      expect(await resolveSlugTrunc('publication', 'old-name-aaaaaaaa')).toMatchObject({
        status: 'redirect',
        seed: { seedUid: ledger },
      })
    }
  })

  test('someone only a claim could show is an unsure miss while claims are unread, held for seconds', async () => {
    claims.set(jane, janeD)
    claimsFail = true
    scope = onlyLedger()
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    const unsure = { status: 'not_found' as const, unsure: true as const }
    expect(await resolveIdentitySegment('jane-d-cccccc44')).toEqual(unsure)
    expect(await resolveIdentitySegment(janeD)).toEqual(unsure)
    // Two that share an address, and it could be either's.
    add(seed(uid('cccccc44', 2), 'identity', { displayName: 'Jane D.' }, OTHER))
    expect(await resolveIdentitySegment('jane-d-cccccc44')).toEqual(unsure)
    expect(await resolveIdentitySegment('old-name-cccccc44')).toEqual(unsure)
    // The stand-in itself is named on the title, so its page prints.
    expect(await resolveIdentitySegment(jane)).toMatchObject({ status: 'ok', claimsUnread: true })
    warn.mockRestore()

    expect(missCacheHeaders({ unsure: true })).toEqual(bodyUnreadCacheHeaders())
    expect(missCacheHeaders({ unsure: true })).toEqual({ 'Cache-Control': 'public, s-maxage=15' })
    expect(missCacheHeaders({})).toEqual(negativeCacheHeaders())
  })
})
