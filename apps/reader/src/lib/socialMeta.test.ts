import { describe, expect, test } from 'bun:test'
import type { SeedRecord } from './query'

// Set at build by astro.config.mjs; Bun reads import.meta.env from the process.
process.env.THEME_VERSION = '0123456789ab'
const { socialMetaForIdentity, socialMetaForPortfolio, socialMetaForPost, socialMetaForPublication } =
  await import('./socialMeta')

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
