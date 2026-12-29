import { describe, expect, test } from 'bun:test'
import { PERMAPRESS_SITE, readSiteSettings } from '../../site-settings.mjs'
import type { SeedRecord } from './query'

// Set at build by astro.config.mjs; Bun reads import.meta.env from the process.
process.env.THEME_VERSION = '0123456789ab'
const {
  hostCardAlt,
  seedUidMeta,
  socialMetaForIdentity,
  socialMetaForPortfolio,
  socialMetaForPost,
  socialMetaForPublication,
} = await import('./socialMeta')

const seed = (schemaName: string, data: Record<string, unknown>): SeedRecord => ({
  seedUid: '0x6a3f1c90b2e44d7a8f05c3e19d2b7a6e40c8f1d3925e7b0a4c6d81f2e3b5a970',
  schemaName,
  timeCreated: 0,
  versionUid: '0xe954a5010e7874d25942345bfb330d1effea3b49f5da1dedde3b77c254e0040f',
  data,
})

const CARD = { twitterCard: 'summary_large_image', imageWidth: 1200, imageHeight: 630, imageType: 'image/png' }

describe('share cards (0206)', () => {
  test('a publication shares its card at the theme version and head version, image or not', () => {
    for (const data of [{ name: 'DeAI News' }, { name: 'DeAI News', logo: 'https://arweave.net/x', coverImage: 'https://arweave.net/y' }]) {
      expect(socialMetaForPublication(seed('publication', data))).toMatchObject({
        ...CARD,
        image:
          '/og/0123456789ab/publications/deai-news-6a3f1c90/0xe954a5010e7874d25942345bfb330d1effea3b49f5da1dedde3b77c254e0040f.png',
        imageAlt: 'DeAI News',
      })
    }
  })

  test('an identity shares its card under identities', () => {
    expect(socialMetaForIdentity(seed('identity', { displayName: 'Keith Axline' }))).toMatchObject({
      ...CARD,
      image:
        '/og/0123456789ab/identities/keith-axline-6a3f1c90/0xe954a5010e7874d25942345bfb330d1effea3b49f5da1dedde3b77c254e0040f.png',
      imageAlt: 'Keith Axline',
      ogType: 'profile',
    })
  })

  test('a portfolio shares its card under portfolios, with its description (0307)', () => {
    expect(
      socialMetaForPortfolio(seed('portfolio', { name: 'Clips', description: 'Reporting, 2019–2026' })),
    ).toMatchObject({
      ...CARD,
      image:
        '/og/0123456789ab/portfolios/clips-6a3f1c90/0xe954a5010e7874d25942345bfb330d1effea3b49f5da1dedde3b77c254e0040f.png',
      imageAlt: 'Clips',
      title: 'Clips · PermaPress',
      description: 'Reporting, 2019–2026',
    })
  })

  test('a post keeps its own image', () => {
    const meta = socialMetaForPost(seed('post', { title: 'A post' }), null)
    expect(meta.image).toBe('/og.png')
  })
})

describe("the site's name", () => {
  const owner = readSiteSettings({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network', SITE_NAME: 'Example Words' })
  const publication = seed('publication', { name: 'The Ledger' })
  const all = (site: typeof owner) => [
    socialMetaForPost(seed('post', { title: 'A post' }), null, site),
    socialMetaForPost(seed('post', { title: 'A post' }), publication, site),
    socialMetaForPublication(publication, site),
    socialMetaForPortfolio(seed('portfolio', { name: 'Clips' }), site),
    socialMetaForIdentity(seed('identity', { displayName: 'Ana Ruiz' }), null, site),
    socialMetaForIdentity(seed('identity', { displayName: 'Ana Ruiz' }), publication, site),
  ]

  test("an owner's titles, descriptions and alt text never say PermaPress", () => {
    const metas = all(owner)
    for (const meta of metas) {
      expect([meta.title, meta.description, meta.imageAlt].join('\n')).not.toContain('PermaPress')
    }
    expect(metas.map((meta) => meta.title)).toEqual([
      'A post · Example Words',
      'A post · The Ledger',
      'The Ledger · Example Words',
      'Clips · Example Words',
      'Ana Ruiz · Example Words',
      'Ana Ruiz · Example Words',
    ])
    // A post with no image of its own takes the default card.
    expect(metas[0]!.imageAlt).toBe('Example Words')
    expect(hostCardAlt(owner)).toBe('Example Words')
  })

  test("permapress.xyz's strings are unchanged", () => {
    expect(
      all(PERMAPRESS_SITE).map(({ title, description, imageAlt }) => [title, description, imageAlt]),
    ).toEqual([
      ['A post · PermaPress', 'A post', 'PermaPress — An escape hatch for walled gardens'],
      ['A post · The Ledger', 'A post', 'PermaPress — An escape hatch for walled gardens'],
      ['The Ledger · PermaPress', 'Publication The Ledger', 'The Ledger'],
      ['Clips · PermaPress', 'Clips', 'Clips'],
      ['Ana Ruiz · PermaPress', 'Identity Ana Ruiz', 'Ana Ruiz'],
      ['Ana Ruiz · PermaPress', 'Kept by The Ledger, not claimed yet.', 'Ana Ruiz'],
    ])
    expect(hostCardAlt(PERMAPRESS_SITE)).toBe('PermaPress — An escape hatch for walled gardens')
  })
})

describe('seedUidMeta', () => {
  const uid = '0x6A3F1C90B2E44D7A8F05C3E19D2B7A6E40C8F1D3925E7B0A4C6D81F2E3B5A970'

  test('is the lowercase uid for 0x and 64 hex digits', () => {
    expect(seedUidMeta(uid)).toBe(uid.toLowerCase())
  })

  test('is null for anything else', () => {
    expect(seedUidMeta('')).toBeNull()
    expect(seedUidMeta(uid.slice(0, -1))).toBeNull()
    expect(seedUidMeta(uid + '0')).toBeNull()
    expect(seedUidMeta(uid.slice(2))).toBeNull()
    expect(seedUidMeta('0x' + 'g'.repeat(64))).toBeNull()
    expect(seedUidMeta(' ' + uid)).toBeNull()
  })
})
