import { describe, expect, test } from 'bun:test'
import { rssItemToSources, type FieldMapping } from '@seedprotocol/mapping'
import { assembleStoredHtml, resolveBylineNames } from './feedMapDeriveAssemble'

const authors = (entries: { value: string; refs: string[] }[]): FieldMapping =>
  ({
    sourceId: 'rss-creator',
    propertyName: 'authors',
    resolve: 'lookup',
    lookup: { entries },
  }) as FieldMapping

const twoAuthors = authors([
  { value: 'Dana Ruiz', refs: ['seed_uid_dana'] },
  { value: 'Sam Okafor', refs: ['seed_uid_sam'] },
])

describe('resolveBylineNames (G07-02)', () => {
  test('prints only the item’s author when the row has several entries', () => {
    const sources = rssItemToSources({ title: 'T', creator: 'Sam Okafor' })
    expect(resolveBylineNames([twoAuthors], sources)).toEqual(['Sam Okafor'])
  })

  test('prints the entry’s spelling when the item’s name matches it in another case', () => {
    const sources = rssItemToSources({ title: 'T', creator: '  dana   ruiz ' })
    expect(resolveBylineNames([twoAuthors], sources)).toEqual(['Dana Ruiz'])
  })

  test('prints the item’s name when no entry names it', () => {
    const sources = rssItemToSources({ title: 'T', creator: 'Mira Chen' })
    expect(resolveBylineNames([twoAuthors], sources)).toEqual(['Mira Chen'])
  })

  test('prints nothing when the item has no author, whatever the entries', () => {
    const sources = rssItemToSources({ title: 'T' })
    expect(resolveBylineNames([twoAuthors], sources)).toEqual([])
  })

  test('the assembled archive names one author', () => {
    const sources = rssItemToSources({ title: 'T', creator: 'Sam Okafor', description: '<p>B</p>' })
    const mappings = [
      { sourceId: 'rss-title', propertyName: 'title' },
      twoAuthors,
      {
        sourceId: 'rss-description',
        propertyName: 'html',
        resolve: 'assemble',
        assemble: { blocks: ['headline', 'byline', 'body'] },
      },
    ] as FieldMapping[]
    const built = assembleStoredHtml({
      bodyHtml: '<p>B</p>',
      bag: { title: 'T' },
      mappings,
      sources,
    })
    expect(built.archiveInput.head.authors).toEqual(['Sam Okafor'])
    expect(built.html).not.toContain('Dana Ruiz')
  })
})
