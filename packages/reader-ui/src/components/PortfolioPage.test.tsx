// 0317: History at the right of the mark row opens the record; the dateline does too unless dates are None.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { portfolioClipFromData } from '@permapress/imprint'
import PortfolioCard from './PortfolioCard'
import { PortfolioGallery } from './PortfolioViews'
import { PortfolioHeader, type PortfolioRecordDates } from './PortfolioPage'

const portfolio = { seedUid: '0x' + 'f'.repeat(64), data: { name: 'Mara Okafor' } }
const record = (dates: PortfolioRecordDates['dates']): PortfolioRecordDates => ({
  publishedAt: 1791574689,
  updatedAt: 1791590000,
  dates,
})
const opens = (html: string) => html.match(/popoverTarget="record-panel"|popovertarget="record-panel"/gi)?.length ?? 0

test('with dates None: History opens the record, and no line is printed under the description', () => {
  const html = renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} record={record('none')} />)
  expect(html).toContain('>History</span>')
  expect(opens(html)).toBe(1)
  expect(html).not.toContain('The record')
  expect(html).not.toContain('Published ')
})

test('with dates Both: History and the dateline both open the record', () => {
  const html = renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} record={record('both')} />)
  expect(opens(html)).toBe(2)
  expect(html).toContain('Updated ')
})

test('Preview (specimen) and manage (no record) draw no History', () => {
  for (const html of [
    renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} record={record('both')} specimen />),
    renderToStaticMarkup(<PortfolioHeader portfolio={portfolio} actions={<button type="button">Edit</button>} />),
  ]) {
    expect(html).not.toContain('History')
    expect(opens(html)).toBe(0)
  }
})

/** A clip that pins a post, in a gallery and then as each card. */
const drawPostClip = (href: string | null) => {
  const url = 'https://permapress.xyz/posts/tide-tables-aaaaaaaa'
  const clip = portfolioClipFromData(
    '0xclip',
    { kind: 'post', url },
    { title: 'Tide tables', summary: 'High water at six.', href },
  )
  return {
    gallery: renderToStaticMarkup(<PortfolioGallery clips={[clip]} />),
    cards: (['row', 'tile', 'featured'] as const).map((layout) =>
      renderToStaticMarkup(<PortfolioCard clip={clip} layout={layout} />),
    ),
  }
}

test("a clip whose post the site doesn't show prints the post's words, and no link in any view (0357)", () => {
  const { gallery, cards } = drawPostClip(null)
  for (const html of [gallery, ...cards]) {
    expect(html).toContain('Tide tables')
    expect(html).not.toContain('<a ')
    expect(html).not.toContain('>Read<')
  }
})

test('a clip whose post is here opens it in the same tab', () => {
  const { gallery, cards } = drawPostClip('/posts/tide-tables-aaaaaaaa')
  for (const html of [gallery, ...cards]) {
    expect(html).toContain('href="/posts/tide-tables-aaaaaaaa"')
    expect(html).not.toContain('target=')
  }
  for (const html of cards) expect(html).toContain('>Read</a>')
})

test("a clip whose post is on its title's own site opens it there, in a new tab (0361)", () => {
  const href = 'https://words.example.org/field-notes-bbbbbbbb/tide-tables-aaaaaaaa'
  const { gallery, cards } = drawPostClip(href)
  for (const html of [gallery, ...cards]) {
    const link = /<a [^>]*>/.exec(html)?.[0]
    expect(link).toContain(`href="${href}"`)
    expect(link).toContain('target="_blank"')
    expect(link).toContain('rel="noopener noreferrer"')
  }
  for (const html of cards) expect(html).toContain('>Read ↗</a>')
})
