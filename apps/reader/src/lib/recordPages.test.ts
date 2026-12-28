// A post's page under a title and its page on the host read and render through one loader each
// (0135), so what differs between them is only what the title decides.
import { beforeEach, expect, mock, test } from 'bun:test'
import type { SeedRecord } from './query'
import { bodyUnreadCacheHeaders, postPageCacheHeaders } from './cacheHeaders'

const uid = (c: string) => `0x${c.repeat(64)}`
let failed = false
let bodyUnread = false
/** The title keeping the identity, when it is a stand-in (0246). */
let keeper: SeedRecord | null = null
/** What the shown version said, where it differs from the post now. */
let versionData: Record<string, unknown> | null = null
const publish = { versionUid: uid('d'), at: 100 }
const view = { publish, previous: null, current: true, before: null }

mock.module('./listings', () => ({
  portfolioListing: async () => null,
  postsForIdentity: async () => [],
  postsForPublication: async () => [],
  publicationPeople: async () => [],
  publicationsByUid: async () => new Map(),
  publicationsFromPosts: () => [],
}))
mock.module('./resolve', () => ({
  identityKeeper: async () => keeper,
  postAuthors: async () => [],
  postBodyUnread: () => bodyUnread,
}))
mock.module('./postHistory', () => ({
  readPortfolioHistory: async () => [],
  readPostHistory: async () => ({ history: failed ? [] : [publish], failed }),
  readPostVersion: async (post: SeedRecord, _history: unknown, version: string) =>
    version === 'known' ? { ...view, read: versionData ? { ...post, data: versionData } : post } : null,
}))

const { loadIdentityPage, loadPostPage, loadPostVersionPage } = await import('./recordPages')

const seed = (c: string, data: Record<string, unknown>) =>
  ({ seedUid: uid(c), timeCreated: 100, data }) as unknown as SeedRecord
const post = seed('a', { title: 'Tide tables', slug: 'tide-tables', importUrl: 'https://Example.com' })
const title = (data: Record<string, unknown> = {}) => seed('b', { name: 'Field Notes', slug: 'field-notes', ...data })

beforeEach(() => {
  failed = false
  bodyUnread = false
  versionData = null
  keeper = null
})

test('a stand-in’s page names the title keeping it, and shares no bio (0246)', async () => {
  const jane = seed('c', { displayName: 'Jane Doe', profile: 'Writes about tides.' })
  const own = await loadIdentityPage(jane)
  expect(own.keptBy).toBeNull()
  expect(own.social.description).toBe('Writes about tides.')

  keeper = title()
  const kept = await loadIdentityPage(jane)
  expect(kept.keptBy).toBe(keeper)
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

test('a post or a title that hides earlier versions has no version pages', async () => {
  const hidden = { earlierVersions: 'hidden' }
  const load = (of: SeedRecord, publication: SeedRecord | null) =>
    loadPostVersionPage(of, publication, { version: 'known', changes: false })
  expect(await load(seed('a', { ...post.data, ...hidden }), null)).toBe('not_found')
  expect(await load(post, title(hidden))).toBe('not_found')
})
