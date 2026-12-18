// 0279: the band draws the sealed `coverFocal` on the public cover and on the authoring app's local
// one, and the centre when there is none.
import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { HeadBand } from './HeadBand'

const UID = '0x6a3f1c90b2e44d7a8f05c3e19d2b7a6e40c8f1d3925e7b0a4c6d81f2e3b5a970'
const band = (data: Record<string, unknown>, cover: { url?: string; node?: boolean }) =>
  renderToStaticMarkup(
    <HeadBand
      kind="identity"
      seed={{ seedUid: UID, data }}
      accent="#0d7e57"
      coverUrl={cover.url ?? null}
      coverNode={cover.node ? <img src="blob:local" alt="" /> : undefined}
    />,
  )

test('the public cover is an img at the sealed point and scale', () => {
  const html = band({ coverFocal: '0.2 0.75 1.25' }, { url: 'https://example.com/c.jpg' })
  expect(html).toContain('object-position:20% 75%')
  expect(html).toContain('transform:scale(1.25)')
  expect(html).toContain('transform-origin:20% 75%')
  expect(html).not.toContain('background-image')
})

test('no coverFocal, or an unreadable one, is the centre with no transform', () => {
  for (const data of [{}, { coverFocal: 'top' }]) {
    const html = band(data, { url: 'https://example.com/c.jpg' })
    expect(html).toContain('object-position:50% 50%')
    expect(html).not.toContain('transform')
  }
})

test('the local cover takes the same point through variables', () => {
  const html = band({ coverFocal: '0 1 1.5' }, { node: true })
  expect(html).toContain('--cover-at:0% 100%')
  expect(html).toContain('--cover-scale:scale(1.5)')
})

test('without a cover the band is drawn from the seed and ignores the point', () => {
  const html = band({ coverFocal: '0 1 1.5' }, {})
  expect(html).not.toContain('object-position')
  expect(html).not.toContain('<img')
})
