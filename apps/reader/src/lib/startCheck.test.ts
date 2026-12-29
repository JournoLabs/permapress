import { describe, expect, test } from 'bun:test'
import { readSiteSettings } from '../../site-settings.mjs'
import { reportListedTitles } from './startCheck'

const ONE = `0x${'6d3f9a21'.repeat(8)}`
const TWO = `0x${'ab12cd34'.repeat(8)}`

const site = readSiteSettings({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'titles', SITE_TITLES: `${ONE},${TWO}` })

type GetSeeds = Parameters<typeof reportListedTitles>[1]

/** A read that answers these seeds, as `[uid, schema]`. */
const answering =
  (...seeds: [string, string][]): GetSeeds =>
  async () =>
    new Map(seeds.map(([seedUid, schemaName]) => [seedUid, { seedUid, schemaName }])) as Awaited<ReturnType<GetSeeds>>

async function logged(getSeeds: GetSeeds, of = site): Promise<string[]> {
  const lines: string[] = []
  await reportListedTitles(of, getSeeds, (line) => lines.push(line))
  return lines
}

describe('reportListedTitles', () => {
  test('says nothing when every listed ID is a live title', async () => {
    expect(await logged(answering([ONE, 'publication'], [TWO, 'publication']))).toEqual([])
  })

  test('names an ID that no live title has', async () => {
    const lines = await logged(answering([ONE, 'publication']))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain(TWO)
    expect(lines[0]).toContain('No live title has this ID')
  })

  test.each([
    ['post', 'is a post, not a title'],
    ['identity', 'is an identity, not a title'],
  ])('says what a %s is', async (schema, words) => {
    const lines = await logged(answering([ONE, 'publication'], [TWO, schema]))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain(`${TWO} ${words}`)
  })

  test('says once that it could not check, and does not reject', async () => {
    const lines = await logged(async () => {
      throw new Error('connect ECONNREFUSED')
    })
    expect(lines).toEqual(["Couldn't check SITE_TITLES: connect ECONNREFUSED"])
  })

  test('reads nothing for a network site', async () => {
    const network = readSiteSettings({ SITE_ADDRESS: 'words.example.org', SITE_SCOPE: 'network' })
    let reads = 0
    const lines = await logged(async () => {
      reads++
      return new Map()
    }, network)
    expect({ lines, reads }).toEqual({ lines: [], reads: 0 })
  })
})
