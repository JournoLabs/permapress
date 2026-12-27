// 0239: PublicLayout's inline script moves a failed `/media/{tx}` image to the next gateway. When
// there is none left, a mark's image gives way to the mark. The pages are static HTML, so React's
// onError never runs on them: this runs the layout's own script over the markup they are sent.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PortfolioHeader, PublicationHeader } from '@permapress/reader-ui'
import { MEDIA_ROUTE_PATH } from './mediaGateways'

const TX = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde'
const UID = `0x${'a'.repeat(64)}`
const layout = readFileSync(new URL('../layouts/PublicLayout.astro', import.meta.url), 'utf8')
const script = /<script is:inline define:vars=\{\{ maxMediaAttempt, mediaRoutePath: MEDIA_ROUTE_PATH \}\}>([\s\S]*?)<\/script>/.exec(layout)![1]

function page(html: string, maxMediaAttempt = 2, mediaRoutePath = MEDIA_ROUTE_PATH) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' })
  dom.window.eval(`const maxMediaAttempt = ${maxMediaAttempt};const mediaRoutePath = ${JSON.stringify(mediaRoutePath)};${script}`)
  dom.window.document.body.innerHTML = html
  const { body } = dom.window.document
  const fail = (el: Element) => el.dispatchEvent(new dom.window.Event('error'))
  return { body, fail }
}

const portfolio = (logo?: string) =>
  renderToStaticMarkup(createElement(PortfolioHeader, { portfolio: { seedUid: UID, data: { name: 'Ana Ruiz', coverImage: 'https://example.com/c.jpg', logo } } }))

test('a portfolio whose logo fails on every gateway shows what one with no logo shows', () => {
  const { body, fail } = page(portfolio(TX))
  const { body: bare } = page(portfolio())
  const logo = () => body.querySelector('header img')
  // mediaUrl names arweave.net here; the site's route is what the script retries.
  logo()?.setAttribute('src', `/media/${TX}`)
  fail(logo()!)
  expect(logo()?.getAttribute('src')).toBe(`/media/${TX}?attempt=1`)
  fail(logo()!)
  expect(logo()?.getAttribute('src')).toBe(`/media/${TX}?attempt=2`)
  fail(logo()!)
  expect(logo() === null).toBe(true)
  const mark = body.querySelector('header span[aria-hidden]')!
  const expected = bare.querySelector('header span[aria-hidden]')!
  expect(mark.textContent).toBe('AR')
  expect(mark.className).toBe(expected.className)
  expect(mark.getAttribute('style')).toBe(expected.getAttribute('style'))
})

test('a title’s logo at another host falls back on its first failure, to its letter', () => {
  const { body, fail } = page(
    renderToStaticMarkup(
      createElement(PublicationHeader, {
        publication: { seedUid: UID, data: { name: 'The Ledger', logo: 'https://example.com/logo.png' } },
      }),
    ),
  )
  fail(body.querySelector('img')!)
  expect(body.querySelector('img') === null).toBe(true)
  expect(body.querySelector('[class*="--mark-ground"]')?.textContent).toBe('L')
})

test('a cover that fails on every gateway gives way to the band drawn without one', () => {
  // Tint is a flat colour; a drawn style carries its own svg.
  for (const bannerStyle of [undefined, 'hatching']) {
    const head = (coverImage?: string) =>
      renderToStaticMarkup(
        createElement(PortfolioHeader, {
          portfolio: { seedUid: UID, data: { name: 'Ana Ruiz', coverImage, bannerStyle } },
        }),
      )
    const { body, fail } = page(head(TX))
    const band = body.querySelector('[data-head-band]')!
    const cover = () => band.querySelector('img')
    cover()!.setAttribute('src', `/media/${TX}`)
    fail(cover()!)
    fail(cover()!)
    expect(cover()?.getAttribute('src')).toBe(`/media/${TX}?attempt=2`)
    fail(cover()!)
    const bare = page(head()).body.querySelector('[data-head-band]')!
    // React numbers the gradient's id by where the band sits in the page
    const html = (el: Element) => el.outerHTML.replace(/b_R_\w+_/g, 'b')
    expect(html(band) === html(bare)).toBe(true)
  }
})

test('an image that is not a mark is left where it is', () => {
  const { body, fail } = page('<img src="https://example.com/photo.jpg" alt="A pier">')
  fail(body.querySelector('img')!)
  expect(body.innerHTML).toBe('<img src="https://example.com/photo.jpg" alt="A pier">')
})

test('the script retries under the path it is given, in src and srcset', () => {
  const { body, fail } = page(`<img src="/m/${TX}" srcset="/m/${TX} 1x, /media/${TX} 2x">`, 2, '/m')
  const img = body.querySelector('img')!
  fail(img)
  expect(img.getAttribute('src')).toBe(`/m/${TX}?attempt=1`)
  expect(img.getAttribute('srcset')).toBe(`/m/${TX}?attempt=1 1x, /media/${TX} 2x`)
})
