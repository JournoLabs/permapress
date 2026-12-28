import { afterEach, describe, expect, test } from 'bun:test'
import { arweaveTxFromMedia, configureMediaRoute, isArweaveTxId, mediaUrl, readerMediaSrc, readerMediaSrcset } from './media'
import { sanitizeHtml } from './sanitize.server'

const TX = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde'
/** Stands in for the site's parser: `/raw/{tx}` anywhere, `/{tx}` on two gateways, nothing after. */
const linkTx = (url: string): string | null => {
  const raw = /^https:\/\/[^?#]*\/raw\/([A-Za-z0-9_-]{43})$/.exec(url)
  const bare = /^https:\/\/(?:arweave\.net|ar\.seedprotocol\.io)\/([A-Za-z0-9_-]{43})$/.exec(url)
  return raw?.[1] ?? bare?.[1] ?? null
}

afterEach(() => configureMediaRoute(null))

describe('without a media route', () => {
  test('mediaUrl names the public gateway', () => {
    expect(mediaUrl(TX)).toBe(`https://arweave.net/${TX}`)
    expect(mediaUrl({ storageTransactionId: TX })).toBe(`https://arweave.net/${TX}`)
  })

  test('body media is left alone', () => {
    const src = `https://arweave.net/raw/${TX}`
    expect(readerMediaSrc(src)).toBe(src)
    expect(sanitizeHtml(`<img src="${src}">`)).toContain(src)
  })
})

describe('with the site media route (0239)', () => {
  const route = () => configureMediaRoute({ path: '/media/', linkTx })

  test('mediaUrl names the route for a tx id, an image seed or a gateway URL', () => {
    route()
    expect(mediaUrl(TX)).toBe(`/media/${TX}`)
    expect(mediaUrl({ storageTransactionId: TX })).toBe(`/media/${TX}`)
    expect(mediaUrl(`https://arweave.net/${TX}`)).toBe(`/media/${TX}`)
    expect(mediaUrl(`https://ar.seedprotocol.io/raw/${TX}`)).toBe(`/media/${TX}`)
  })

  test('URLs that are not a tx on a known gateway are unchanged', () => {
    route()
    for (const url of [
      `https://example.com/${TX}`,
      `https://arweave.net/${TX}/index.html`,
      'https://arweave.net/graphql',
      'data:image/png;base64,AAAA',
    ]) {
      expect(readerMediaSrc(url)).toBe(url)
    }
  })

  test('srcset candidates keep their descriptors', () => {
    route()
    expect(readerMediaSrcset(`https://permagate.io/raw/${TX} 2x, https://example.com/a.png 1x`)).toBe(
      `/media/${TX} 2x, https://example.com/a.png 1x`,
    )
  })

  test('the sanitizer routes body media and links to a whole transaction', () => {
    route()
    const ours = 'https://api.example.com/api/seed-gateway'
    const html = sanitizeHtml(
      `<a href="${ours}/raw/${TX}">file</a><a href="https://example.com/post">post</a>` +
        `<img src="https://arweave.net/raw/${TX}" alt="">`,
    )
    expect(html).toContain(`<img src="/media/${TX}"`)
    expect(html).toContain(`href="/media/${TX}"`)
    expect(html).toContain('href="https://example.com/post"')
  })
})

test('arweaveTxFromMedia reads a /raw/ URL under a path prefix', () => {
  expect(arweaveTxFromMedia(`https://api.example.com/api/seed-gateway/raw/${TX}`)).toBe(TX)
  expect(arweaveTxFromMedia(`https://arweave.net/raw/${TX}`)).toBe(TX)
  expect(arweaveTxFromMedia(`https://arweave.net/${TX}`)).toBe(TX)
})

test('arweaveTxFromMedia reads an ar:// link', () => {
  expect(arweaveTxFromMedia(`ar://${TX}`)).toBe(TX)
  expect(arweaveTxFromMedia('ar://not-a-tx')).toBeNull()
})

test('a transaction id is 43 base64url characters and nothing else', () => {
  expect(isArweaveTxId(TX)).toBe(true)
  for (const value of ['', TX.slice(1), `${TX}a`, ` ${TX}`, `${TX.slice(1)}+`, `ar://${TX}`]) {
    expect(isArweaveTxId(value)).toBe(false)
  }
})
