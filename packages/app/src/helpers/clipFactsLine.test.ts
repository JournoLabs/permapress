// G13-01: the manage row prints a clip's facts in the card's per-kind order (0198, 0210), so the
// author sees what readers will see. The row builds its line with clipFactsLine; the card draws
// reader's PortfolioFacts, read here from the rendered PortfolioPage, as Preview and the site show it.
// Both must print the same facts for every kind.
import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PORTFOLIO_KINDS, portfolioKindLabel, type PortfolioClip, type PortfolioClipPost } from '@permapress/imprint'
import { PortfolioPage } from '@permapress/reader-ui'
import { clipFactsLine, portfolioClipFromFields, type ClipFieldValues } from './portfolioWork'

const fields: ClipFieldValues = {
  kind: 'page',
  url: 'https://www.example.com/story',
  title: 'A story',
  outlet: 'The Example',
  role: 'Reporter',
  note: '',
  datePublished: '2025-06-14',
  copy: '',
  savedAt: '',
  duration: '42:10',
  width: '1600',
  height: '900',
  pages: '12',
  hasFile: false,
  hasImage: false,
}

const post: PortfolioClipPost = { title: 'A post', summary: '', href: '' }

/**
 * The card's facts line as a reader sees it, in a one-clip List section: the paragraph that opens
 * with the kind word, as text, split on the separator.
 */
function cardFacts(clip: PortfolioClip): string[] {
  const html = renderToStaticMarkup(
    createElement(PortfolioPage, {
      portfolio: { seedUid: '', data: { name: 'Work' } },
      sections: [{ id: 's1', name: 'Work', view: 'list', order: 'manual', clips: [clip] }],
    }),
  )
  const kind = `<b class="font-semibold text-ink-2">${portfolioKindLabel(clip.kind)}</b>`
  const start = html.indexOf(kind)
  expect(start).toBeGreaterThan(-1)
  const line = html.slice(start, html.indexOf('</p>', start))
  return line.replace(/<[^>]+>/g, '').split(' · ')
}

test('every kind: the row prints the card’s facts in the card’s order', () => {
  for (const { value: kind } of PORTFOLIO_KINDS) {
    const clip = portfolioClipFromFields('c1', { ...fields, kind }, kind === 'post' ? post : null)
    expect(clipFactsLine(clip)).toEqual(cardFacts(clip))
  }
})

test('missing facts drop out of both lines alike', () => {
  const sparse = { ...fields, outlet: '', url: '', role: '', datePublished: '', duration: '', width: '', pages: '' }
  for (const { value: kind } of PORTFOLIO_KINDS) {
    const clip = portfolioClipFromFields('c1', { ...sparse, kind }, null)
    expect(clipFactsLine(clip)).toEqual(cardFacts(clip))
  }
})

test('per-kind order: a Site puts role before date, a PDF ends with its pages', () => {
  expect(clipFactsLine(portfolioClipFromFields('c1', { ...fields, kind: 'site' }, null))).toEqual([
    'Site',
    'The Example',
    'Reporter',
    '14 Jun 2025',
  ])
  expect(clipFactsLine(portfolioClipFromFields('c1', { ...fields, kind: 'document' }, null))).toEqual([
    'PDF',
    'The Example',
    '14 Jun 2025',
    '12 pages',
  ])
  expect(clipFactsLine(portfolioClipFromFields('c1', { ...fields, kind: 'post' }, post))).toEqual([
    'Post',
    'PermaPress',
    '14 Jun 2025',
  ])
})

test('an unknown kind reads as an Article, as the card does', () => {
  const clip = portfolioClipFromFields('c1', { ...fields, kind: '' }, null)
  expect(clip.kind).toBe('page')
  expect(clipFactsLine(clip)).toEqual(['Article', 'The Example', '14 Jun 2025', 'Reporter'])
})
