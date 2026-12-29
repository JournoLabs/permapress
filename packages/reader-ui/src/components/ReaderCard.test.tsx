// 0243: a card prints a reading time only from a sealed word count, and ends at the date without one.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import ReaderCard from './ReaderCard'

const uid = (n: number) => `0x${n.toString(16).padStart(64, '0')}`
const card = (data: Record<string, unknown>) =>
  renderToStaticMarkup(
    <ReaderCard
      post={{ seedUid: uid(1), timeCreated: 0, data: { title: 'A post', ...data } }}
      publication={{ seedUid: uid(2), data: { name: 'The Ledger' } }}
      href="/x"
    />,
  )

test('a sealed word count prints after the date', () => {
  expect(card({ wordCount: '440' })).toContain('</time><span aria-hidden="true">·</span><span>2 min read</span>')
})

test('without one, the line ends at the date', () => {
  const html = card({ html: `https://arweave.net/raw/${'a'.repeat(43)}` })
  expect(html).not.toContain('min read')
  expect(html).toContain('</time></div>')
})
