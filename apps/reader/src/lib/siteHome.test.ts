// A titles site's home page, and which pages ask not to be indexed (0357).
import { expect, mock, test } from 'bun:test'
import { PERMAPRESS_SITE, readSiteSettings } from '../../site-settings.mjs'
import type { SeedRecord } from './query'
import type { PageKind, SiteScope } from './siteScope'

const uid = (c: string) => `0x${c.repeat(64)}`
const title = (c: string, name: string) =>
  ({ seedUid: uid(c), schemaName: 'publication', data: { name, slug: name.toLowerCase() } }) as unknown as SeedRecord
const [ledger, tides] = [title('a', 'Ledger'), title('b', 'Tides')]

const settings = (more: Record<string, string>) => readSiteSettings({ SITE_ADDRESS: 'words.example.org', ...more })
const network = settings({ SITE_SCOPE: 'network' })
const titled = (...listed: SeedRecord[]) =>
  settings({ SITE_SCOPE: 'titles', SITE_TITLES: listed.map((t) => t.seedUid).join(',') })

mock.module('./siteConfig', () => ({ siteConfig: () => network }))
mock.module('./query', () => ({
  siteQueryBySchema: null,
  siteGetSeeds: null,
  siteGetClaims: null,
  siteClaimsByIdentity: null,
}))
const { pageIndexed } = await import('./siteScope')
const { siteHome } = await import('./siteHome')

/** A scope whose titles read gives these, which are the listed ones that are live. */
const live = (...titles: SeedRecord[]) => ({ titles: async () => titles }) as unknown as SiteScope

test('a network site keeps its own home, and reads nothing for it', async () => {
  const unread = {
    titles: async () => {
      throw new Error('read')
    },
  } as unknown as SiteScope
  expect(await siteHome(network, unread)).toEqual({ kind: 'network' })
  expect(await siteHome(PERMAPRESS_SITE, unread)).toEqual({ kind: 'network' })
})

test('one listed title is where the home page goes', async () => {
  expect(await siteHome(titled(ledger), live(ledger))).toEqual({
    kind: 'redirect',
    location: '/ledger-aaaaaaaa',
  })
})

test('two listed titles are listed, in the order given', async () => {
  expect(await siteHome(titled(tides, ledger), live(tides, ledger))).toEqual({ kind: 'list', titles: [tides, ledger] })
})

test('two listed with one unpublished is a list of one, not a redirect', async () => {
  expect(await siteHome(titled(ledger, tides), live(tides))).toEqual({ kind: 'list', titles: [tides] })
})

test('no listed title left is no home page', async () => {
  expect(await siteHome(titled(ledger), live())).toEqual({ kind: 'none' })
  expect(await siteHome(titled(ledger, tides), live())).toEqual({ kind: 'none' })
})

test('a titles read that fails is an error, not an empty home', async () => {
  const down = {
    titles: async () => {
      throw new Error('EAS did not answer')
    },
  } as unknown as SiteScope
  await expect(siteHome(titled(ledger), down)).rejects.toThrow('EAS did not answer')
})

const KINDS: PageKind[] = ['title', 'post', 'person', 'portfolio', 'list', 'missing']
const indexed = (site: typeof network) => KINDS.filter((kind) => pageIndexed(site, kind))

test('permapress.xyz asks for no page to be left out', () => {
  expect(indexed(PERMAPRESS_SITE)).toEqual(KINDS)
})

test("an owner's network site is indexed only when it says so, and never its 404", () => {
  expect(indexed(network)).toEqual([])
  expect(indexed(settings({ SITE_SCOPE: 'network', SITE_INDEX: 'off' }))).toEqual([])
  expect(indexed(settings({ SITE_SCOPE: 'network', SITE_INDEX: 'on' }))).toEqual(
    KINDS.filter((kind) => kind !== 'missing'),
  )
})

test("a titles site is indexed, but not people's pages or its 404", () => {
  expect(indexed(titled(ledger))).toEqual(['title', 'post', 'portfolio', 'list'])
})
