// G06-02: a failed extraction must reach the machine's failure state.
// G06-05: relative src and href resolve against the page URL, keeping its scheme.
// Runs the real processHtml actor; requestHtml and createPost are stubbed.
import { describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createActor, fromCallback, waitFor } from 'xstate'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser, Node: dom.window.Node })

const { importPostMachine } = await import('./importPostMachine')
const { materializeImportedHtmlImages } = await import('~/helpers/materializeImportedHtmlImages')

const para = 'This is a sentence of body text that Readability will keep as content. '.repeat(8)
const page = `<!doctype html><html><head><title>Post</title></head><body><article>
<h1>Post</h1><p>${para}</p>
<p><img src="cover.jpg" alt="c"> <a href="../other/">sibling</a></p>
<p>${para}</p><p>${para}</p></article></body></html>`

const start = (url: string, html: string) => {
  const machine = importPostMachine.provide({
    actors: {
      requestHtml: fromCallback(({ sendBack }) => { sendBack({ type: 'htmlReceived', html }) }) as any,
      createPost: fromCallback(() => {}) as any,
    },
  })
  return createActor(machine, { input: { url, createItem: (() => {}) as any } as any }).start()
}

const settle = async (actor: ReturnType<typeof start>) => {
  try {
    await waitFor(actor, (s) => s.status === 'done' || s.value === 'creatingPost', { timeout: 1000 })
  } catch { /* timed out: still running */ }
  return actor.getSnapshot()
}

describe('a failed extraction', () => {
  test('empty html reaches failure', async () => {
    const snapshot = await settle(start('https://example.com/post', ''))
    expect(snapshot.value).toBe('failure')
    expect(snapshot.context.failedStep).toBe('extract')
  })

  test('a page Readability finds no article in reaches failure', async () => {
    const snapshot = await settle(start('https://example.com/post', '<html><body></body></html>'))
    expect(snapshot.value).toBe('failure')
    expect(snapshot.context.failedStep).toBe('extract')
  })

  test('an invalid page URL reaches failure', async () => {
    const snapshot = await settle(start('not a url', page))
    expect(snapshot.value).toBe('failure')
  })
})

describe('relative URLs', () => {
  const processed = async (url: string, html = page) => {
    const snapshot = await settle(start(url, html))
    expect(snapshot.value).toBe('creatingPost')
    return snapshot.context.processedHtml as string
  }

  test('path-relative src and href resolve against the page URL', async () => {
    const html = await processed('https://example.com/blog/post/')
    expect(html.match(/<img[^>]*src="([^"]+)"/)?.[1]).toBe('https://example.com/blog/post/cover.jpg')
    expect(html.match(/<a[^>]*href="([^"]+)"/)?.[1]).toBe('https://example.com/blog/other/')
  })

  test('an http page keeps http', async () => {
    const html = await processed('http://example.com/blog/post/')
    expect(html.match(/<img[^>]*src="([^"]+)"/)?.[1]).toBe('http://example.com/blog/post/cover.jpg')
  })

  const withBody = (inner: string, head = '') => page.replace('<head>', `<head>${head}`).replace(/<p><img.*<\/p>/, inner)
  const picture = '<p><picture><source srcset="/img/a.webp 600w"><img src="a.png" srcset="/img/a-600.png 600w, a-900.png 900w"></picture></p>'
  const attr = (html: string, tag: string, name: string) => html.match(new RegExp(`<${tag}[^>]* ${name}="([^"]*)"`))?.[1]

  test('relative srcset resolves against the page URL', async () => {
    const html = await processed('https://example.com/blog/post/', withBody(picture))
    expect(attr(html, 'source', 'srcset')).toBe('https://example.com/img/a.webp 600w')
    expect(attr(html, 'img', 'srcset')).toBe('https://example.com/img/a-600.png 600w, https://example.com/blog/post/a-900.png 900w')
  })

  test('a relative lazy-load address resolves against the page URL', async () => {
    const html = await processed('https://example.com/blog/post/', withBody('<p><img class="lazy" data-src="/img/a.jpg" alt="a"></p>'))
    expect(attr(html, 'img', 'src')).toBe('https://example.com/img/a.jpg')
  })

  test.each([
    ['absolute', 'https://cdn.example.com/x/', 'https://cdn.example.com/x/a-900.png'],
    ['relative', '/assets/', 'https://example.com/assets/a-900.png'],
    ['not a web address', 'data:text/plain,x', 'https://example.com/blog/post/a-900.png'],
  ])('a page\'s own <base href> is kept: %s', async (_, base, expected) => {
    const html = await processed('https://example.com/blog/post/', withBody(picture, `<base href="${base}">`))
    expect(attr(html, 'img', 'srcset')).toBe(`${new URL(expected).origin}/img/a-600.png 600w, ${expected} 900w`)
    expect(attr(html, 'img', 'src')).toBe(expected.replace('a-900', 'a'))
  })

  test('an in-page link points at the original page, with or without its own <base>', async () => {
    const link = withBody('<p><a href="#note">note</a></p>')
    expect(attr(await processed('https://example.com/post', link), 'a', 'href')).toBe('https://example.com/post#note')
    const based = withBody('<p><a href="#note">note</a></p>', '<base href="/assets/">')
    expect(attr(await processed('https://example.com/post', based), 'a', 'href')).toBe('https://example.com/assets/#note')
  })

  test('an image fetched from its resolved address keeps no other', async () => {
    const html = await processed('https://example.com/blog/post/', withBody(
      `${picture}<p><img class="lazy" data-src="/img/b.jpg" data-srcset="/img/b-600.jpg 600w" alt="b"></p>`,
    ))
    const requested: string[] = []
    const inlined = await materializeImportedHtmlImages(html, 'https://example.com/blog/post/', async (url: string) => {
      requested.push(url)
      return 'data:image/png;base64,AA=='
    })
    expect(requested).toEqual(['https://example.com/blog/post/a.png', 'https://example.com/img/b.jpg'])
    expect(inlined).not.toMatch(/ srcset=|<source/)
  })
})
