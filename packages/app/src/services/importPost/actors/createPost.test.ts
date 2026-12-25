// PP-0211: Bring in fetches a page's images a few at a time and each address once, the feature
// image included. One that fails keeps its original src and stops no other.
import { afterEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import { createActor, createMachine } from 'xstate'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser })

const { createPost } = await import('./createPost')
const { IMAGE_FETCH_LIMIT } = await import('~/helpers/importedImages')

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

function stubFetch(status: (url: string) => number = () => 200) {
  const requested: string[] = []
  const load = { now: 0, most: 0 }
  globalThis.fetch = (async (url: string) => {
    requested.push(url)
    load.now += 1
    load.most = Math.max(load.most, load.now)
    await new Promise((resolve) => setTimeout(resolve, 5))
    load.now -= 1
    const code = status(url)
    if (code === 0) throw new TypeError('Failed to fetch')
    return {
      ok: code === 200,
      status: code,
      headers: new Headers({ 'content-type': 'image/png' }),
      blob: async () => new Blob([url], { type: 'image/png' }),
    }
  }) as unknown as typeof fetch
  return { requested, load }
}

const inlined = (url: string) => `data:image/png;base64,${btoa(url)}`

async function importPost(processedHtml: string, featuredImageUrl?: string) {
  const post: Record<string, string> = {}
  const context = {
    processedHtml,
    url: 'https://example.com/blog/post/',
    createItem: async () => post,
    extractedMetadata: { featuredImageUrl },
  }
  const type = await new Promise<string>((resolve) => {
    const parent = createMachine({
      invoke: { src: createPost as any, input: { context } },
      on: { '*': { actions: ({ event }: any) => resolve(event.type) } },
    } as any)
    createActor(parent).start()
  })
  expect(type).toBe('createPostSuccess')
  return post
}

test('fetches the images side by side, never more than the limit', async () => {
  const { requested, load } = stubFetch()
  const srcs = Array.from({ length: IMAGE_FETCH_LIMIT * 2 + 1 }, (_, i) => `https://example.com/${i}.png`)
  const post = await importPost(srcs.map((src) => `<img src="${src}">`).join(''))
  expect(requested).toHaveLength(srcs.length)
  expect(load.most).toBe(IMAGE_FETCH_LIMIT)
  expect(post.html).toBe(srcs.map((src) => `<img src="${inlined(src)}">`).join(''))
})

test('an address used twice, and as the feature image, is fetched once', async () => {
  const { requested } = stubFetch()
  const cover = 'https://example.com/blog/post/cover.png'
  const post = await importPost(`<img src="cover.png"><img src="${cover}">`, cover)
  expect(requested).toEqual([cover])
  expect(post.featureImage).toBe(inlined(cover))
  expect(post.html).toBe(`<img src="${inlined(cover)}"><img src="${inlined(cover)}">`)
})

test('an image that fails keeps its src and the others are inlined', async () => {
  stubFetch((url) => (url.endsWith('gone.png') ? 404 : url.endsWith('offline.png') ? 0 : 200))
  const post = await importPost(
    '<img src="gone.png"><img src="offline.png"><img src="https://"><img src="ok.png">',
    'https://example.com/blog/post/gone.png',
  )
  expect(post.featureImage).toBeUndefined()
  expect(post.html).toBe(
    `<img src="gone.png"><img src="offline.png"><img src="https://"><img src="${inlined('https://example.com/blog/post/ok.png')}">`,
  )
})
