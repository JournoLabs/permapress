// A post's page under a title and its page on the host read and render through one loader each
// (0135), so what differs between them is only what the title decides.
import { beforeEach, expect, mock, test } from 'bun:test'
import { PERMAPRESS_SITE, readSiteSettings } from '../../site-settings.mjs'
import type { SeedRecord } from './query'
import { bodyUnreadCacheHeaders, liveIndexCacheHeaders, postPageCacheHeaders } from './cacheHeaders'

const uid = (c: string) => `0x${c.repeat(64)}`
let failed = false
let bodyUnread = false
/** EAS didn't answer for claims, so a claimed stand-in prints as itself (0348). */
let claimsUnread = false
/** Who the post's byline names today. */
let authors: SeedRecord[] = []
/** The title keeping the identity, when it is a stand-in (0246). */
let keeper: SeedRecord | null = null
/** What the shown version said, where it differs from the post now. */
let versionData: Record<string, unknown> | null = null
/** Reads `siteScope` made, and whether they fail. */
let scopeReads: string[] = []
let scopeDown = false
const publish = { versionUid: uid('d'), at: 100 }
const view = { publish, previous: null, current: true, before: null }

mock.module('./listings', () => ({
  portfolioListing: async () => null,
  postsForIdentity: async () => ({ posts: [], claimsUnread }),
  postsForPublication: async () => [],
  publicationPeople: async () => ({ people: authors, claimsUnread }),
  publicationsByUid: async () => new Map(),
  publicationsFromPosts: () => [],
}))
const scopeRead = (name: string) => async () => {
  scopeReads.push(name)
  if (scopeDown) throw new Error(`${name} did not answer`)
  return new Map()
}
const reads = {
  queryBySchema: scopeRead('queryBySchema'),
  getSeeds: scopeRead('getSeeds'),
  getClaims: scopeRead('getClaims'),
  claimsByIdentity: scopeRead('claimsByIdentity'),
}
mock.module('./query', () => ({
  siteQueryBySchema: reads.queryBySchema,
  siteGetSeeds: reads.getSeeds,
  siteGetClaims: reads.getClaims,
  siteClaimsByIdentity: reads.claimsByIdentity,
}))
// The loaders ask the real rules, for whichever site a test is on.
const { createSiteScope } = await import('./siteScope')
const scopeOf = (more: Record<string, string>) =>
  createSiteScope(readSiteSettings({ SITE_ADDRESS: 'words.example.org', ...more }), reads as never)
let scope = createSiteScope(PERMAPRESS_SITE, reads as never)
/** The site the pages are on, which decides whose address a title's own can stand in for (0361). */
let site = PERMAPRESS_SITE
mock.module('./siteConfig', () => ({ siteConfig: () => site }))
mock.module('./siteScope', () => ({
  siteScope: {
    shows: (s: SeedRecord) => scope.shows(s),
    showsNamed: (s: SeedRecord) => scope.showsNamed(s),
  },
}))
mock.module('./resolve', () => ({
  identityKeeper: async () => keeper,
  postAuthors: async () => ({ authors, claimsUnread }),
  postBodyUnread: () => bodyUnread,
}))
mock.module('./postHistory', () => ({
  readPortfolioHistory: async () => [],
  readPostHistory: async () => ({ history: failed ? [] : [publish], failed }),
  readPostVersion: async (post: SeedRecord, _history: unknown, version: string) =>
    version === 'known' ? { ...view, read: versionData ? { ...post, data: versionData } : post } : null,
}))

const { loadIdentityPage, loadPostPage, loadPostVersionPage, loadPublicationPage } = await import('./recordPages')

const seed = (c: string, data: Record<string, unknown>) =>
  ({ seedUid: uid(c), timeCreated: 100, data }) as unknown as SeedRecord
const post = seed('a', { title: 'Tide tables', slug: 'tide-tables', importUrl: 'https://Example.com' })
const title = (data: Record<string, unknown> = {}) => seed('b', { name: 'Field Notes', slug: 'field-notes', ...data })

beforeEach(() => {
  failed = false
  bodyUnread = false
  claimsUnread = false
  authors = []
  versionData = null
  keeper = null
  site = PERMAPRESS_SITE
  scope = createSiteScope(PERMAPRESS_SITE, reads as never)
  scopeReads = []
  scopeDown = false
})

test('a stand-in’s page names the title keeping it, and shares no bio (0246)', async () => {
  const jane = seed('c', { displayName: 'Jane Doe', profile: 'Writes about tides.' })
  const own = await loadIdentityPage(jane)
  expect(own.keptBy).toBeNull()
  expect(own.social.description).toBe('Writes about tides.')

  keeper = title()
  const kept = await loadIdentityPage(jane)
  expect(kept.keptBy).toMatchObject(keeper!)
  expect(kept.social.description).toBe('Kept by Field Notes, not claimed yet.')
})

test('a title gives the page its path, name and canonical home; the host gives none', async () => {
  const titled = await loadPostPage(post, title({ canonicalHome: 'source' }))
  expect(titled.canonicalPath).toBe('/field-notes-bbbbbbbb/tide-tables-aaaaaaaa')
  expect(titled.canonicalUrl).toBe('https://example.com/')
  expect(titled.social.title).toBe('Tide tables · Field Notes')

  const hosted = await loadPostPage(post, null)
  expect(hosted.canonicalPath).toBe('/posts/tide-tables-aaaaaaaa')
  expect(hosted.canonicalUrl).toBeUndefined()
  expect(hosted.social.title).toBe('Tide tables · PermaPress')
})

test('an unread body or history takes the short cache headers on both routes', async () => {
  for (const publication of [title(), null]) {
    failed = bodyUnread = false
    expect((await loadPostPage(post, publication)).cache).toEqual(postPageCacheHeaders())
    bodyUnread = true
    expect((await loadPostPage(post, publication)).cache).toEqual(bodyUnreadCacheHeaders())
    bodyUnread = false
    failed = true
    expect((await loadPostPage(post, publication)).cache).toEqual(bodyUnreadCacheHeaders())
  }
})

test('a version is a page, not found, or unavailable when EAS did not answer', async () => {
  const load = (publication: SeedRecord | null, version: string, of = post) =>
    loadPostVersionPage(of, publication, { version, changes: false })
  for (const publication of [title(), null]) {
    failed = false
    expect(await load(publication, 'known')).toMatchObject({ publication, post, view: { current: true } })
    expect(await load(publication, 'other')).toBe('not_found')
    failed = true
    expect(await load(publication, 'known')).toBe('unavailable')
  }
})

test('a version page names the same canonical page as the post page (0343)', async () => {
  // The shown version had another address; the post as it is now decides, as on its own page.
  versionData = { title: 'Tide tables', slug: 'tide-tables', importUrl: 'https://old.example.com/' }
  const noOriginal = seed('a', { title: 'Tide tables', slug: 'tide-tables' })
  const cases = [
    { of: post, publication: title({ canonicalHome: 'source' }), canonicalUrl: 'https://example.com/' },
    { of: noOriginal, publication: title({ canonicalHome: 'source' }), canonicalUrl: undefined },
    { of: post, publication: title(), canonicalUrl: undefined },
    { of: post, publication: null, canonicalUrl: undefined },
  ]
  for (const { of, publication, canonicalUrl } of cases) {
    const current = await loadPostPage(of, publication)
    expect(current.canonicalUrl).toBe(canonicalUrl)
    for (const changes of [false, true]) {
      const version = await loadPostVersionPage(of, publication, { version: 'known', changes })
      if (typeof version === 'string') throw new Error(version)
      expect(version.canonicalUrl).toBe(canonicalUrl)
      expect(version.canonicalPath).toBe(current.canonicalPath)
    }
  }
})

const OWN = 'https://words.example.org'
const OWN_TITLE = `${OWN}/field-notes-bbbbbbbb`
const OWN_POST = `${OWN_TITLE}/tide-tables-aaaaaaaa`
const networkSite = readSiteSettings({ SITE_ADDRESS: 'net.example.org', SITE_SCOPE: 'network' })
const shelfSite = readSiteSettings({ SITE_ADDRESS: 'shelf.example.net', SITE_SCOPE: 'titles', SITE_TITLES: uid('b') })

/** What a title's page, its post's page and that post's version pages name as canonical. */
async function canonicals(publication: SeedRecord, of = post) {
  const versions = await Promise.all(
    [false, true].map(async (changes) => {
      const page = await loadPostVersionPage(of, publication, { version: 'known', changes })
      if (typeof page === 'string') throw new Error(page)
      return page.canonicalUrl
    }),
  )
  const current = (await loadPostPage(of, publication)).canonicalUrl
  expect(versions).toEqual([current, current])
  return { title: (await loadPublicationPage(publication, { host: 'example.com' })).canonicalUrl, post: current }
}

test("a title's own site is canonical for its page, its posts and their versions (0361)", async () => {
  for (const on of [PERMAPRESS_SITE, networkSite]) {
    site = on
    expect(await canonicals(title({ homeAddress: OWN }))).toEqual({ title: OWN_TITLE, post: OWN_POST })
  }
})

test("a post's original page comes before its title's own site, which a post without one names", async () => {
  const both = title({ homeAddress: OWN, canonicalHome: 'source' })
  expect(await canonicals(both)).toEqual({ title: OWN_TITLE, post: 'https://example.com/' })
  const noOriginal = seed('a', { title: 'Tide tables', slug: 'tide-tables' })
  expect(await canonicals(both, noOriginal)).toEqual({ title: OWN_TITLE, post: OWN_POST })
})

test('an address cleared or that is no https origin, and a post in no title, keep the page here', async () => {
  const none = { title: undefined, post: undefined }
  for (const homeAddress of ['http://words.example.org', '']) {
    expect(await canonicals(title({ homeAddress }))).toEqual(none)
  }
  expect((await loadPostPage(post, null)).canonicalUrl).toBeUndefined()
})

test('a titles site names itself, whatever address its title has, but for an original page', async () => {
  site = shelfSite
  expect(await canonicals(title({ homeAddress: OWN }))).toEqual({ title: undefined, post: undefined })
  const both = title({ homeAddress: OWN, canonicalHome: 'source' })
  expect(await canonicals(both)).toEqual({ title: undefined, post: 'https://example.com/' })
})

test('a post or a title that hides earlier versions has no version pages', async () => {
  const hidden = { earlierVersions: 'hidden' }
  const load = (of: SeedRecord, publication: SeedRecord | null) =>
    loadPostVersionPage(of, publication, { version: 'known', changes: false })
  expect(await load(seed('a', { ...post.data, ...hidden }), null)).toBe('not_found')
  expect(await load(post, title(hidden))).toBe('not_found')
})

test("a version page prints today's claim", async () => {
  // The version is from before the claim; its byline is whoever postAuthors names now.
  versionData = { title: 'Tide tables', authors: [uid('e')] }
  authors = [seed('9', { displayName: 'Jane D.' })]
  const page = await loadPostVersionPage(post, null, { version: 'known', changes: false })
  if (typeof page === 'string') throw new Error(page)
  expect(page.authors.map((a) => a.seedUid)).toEqual([uid('9')])
  expect(page.cache).toEqual(postPageCacheHeaders())
})

test('an unread claim takes the short cache headers on every page that prints a byline', async () => {
  const caches = async () => {
    const version = await loadPostVersionPage(post, null, { version: 'known', changes: false })
    if (typeof version === 'string') throw new Error(version)
    return [
      (await loadPostPage(post, null)).cache,
      version.cache,
      (await loadIdentityPage(seed('c', { displayName: 'Jane Doe' }))).cache,
      (await loadPublicationPage(title(), { host: 'example.com' })).cache,
    ]
  }
  expect(await caches()).toEqual([postPageCacheHeaders(), postPageCacheHeaders(), liveIndexCacheHeaders(), liveIndexCacheHeaders()])
  claimsUnread = true
  expect(await caches()).toEqual(Array(4).fill(bodyUnreadCacheHeaders()))
})

test("an identity page takes the short headers when its address's claim was unread", async () => {
  const page = await loadIdentityPage(seed('c', { displayName: 'Jane Doe' }), { claimsUnread: true })
  expect(page.cache).toEqual(bodyUnreadCacheHeaders())
})

/** Every page that lists people, and the identity page with the title keeping it (0357). */
async function links() {
  const posted = await loadPostPage(post, null)
  const version = await loadPostVersionPage(post, null, { version: 'known', changes: false })
  if (typeof version === 'string') throw new Error(version)
  const titled = await loadPublicationPage(title(), { host: 'example.com' })
  return {
    linked: [posted.authors, version.authors, titled.people].map((list) => list.map((a) => a.linked)),
    caches: [posted.cache, version.cache, titled.cache],
  }
}

const titlesSite = (more: Record<string, string> = {}) =>
  scopeOf({ SITE_SCOPE: 'titles', SITE_TITLES: uid('b'), ...more })
const byline = () => [seed('8', { displayName: 'Ana' }), seed('9', { displayName: 'Bo' })]
const identity = () => seed('c', { displayName: 'Jane Doe' })

test('a titles site links the people its pages name without reading who its titles name', async () => {
  scope = titlesSite()
  authors = byline()
  // The read of every listed title's posts is down: no page that only names people needs it.
  scopeDown = true
  expect(await links()).toEqual({
    linked: Array(3).fill([true, true]),
    caches: [postPageCacheHeaders(), postPageCacheHeaders(), liveIndexCacheHeaders()],
  })
  expect(scopeReads).toEqual([])
})

test('a hidden person is named without a link, in either scope', async () => {
  authors = byline()
  for (const on of [titlesSite({ SITE_HIDDEN: uid('9') }), scopeOf({ SITE_SCOPE: 'network', SITE_HIDDEN: uid('9') })]) {
    scope = on
    expect((await links()).linked).toEqual(Array(3).fill([true, false]))
  }
})

test('permapress.xyz links everyone and reads nothing more', async () => {
  authors = byline()
  keeper = { ...title(), schemaName: 'publication' } as SeedRecord
  expect((await links()).linked).toEqual(Array(3).fill([true, true]))
  await loadIdentityPage(identity())
  expect(scopeReads).toEqual([])
})
