// G06-02: a failed extraction must reach the machine's failure state.
// G06-05: relative src and href resolve against the page URL, keeping its scheme.
// Runs the real processHtml actor; requestHtml and createPost are stubbed.
import { describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createActor, fromCallback, waitFor } from 'xstate'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser, Node: dom.window.Node })

const { importPostMachine } = await import('./importPostMachine')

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
  const processed = async (url: string) => {
    const snapshot = await settle(start(url, page))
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
})
