// G06-06: convertImageToDataUrl rejects anything that isn't an image, and Bring-in keeps the
// original src instead of inlining an error page.
import { afterEach, describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser, FileReader: dom.window.FileReader })

const { convertImageToDataUrl } = await import('./image')
const { materializeImportedHtmlImages } = await import('./materializeImportedHtmlImages')

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

// The body is a jsdom Blob so jsdom's FileReader can read it.
const stubFetch = (status: number, contentType: string, body: string) => {
  const requested: string[] = []
  globalThis.fetch = (async (url: string) => {
    requested.push(String(url))
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: new Headers({ 'content-type': contentType }),
      blob: async () => new dom.window.Blob([body], { type: contentType }),
    }
  }) as unknown as typeof fetch
  return requested
}

describe('convertImageToDataUrl', () => {
  test('inlines an image', async () => {
    stubFetch(200, 'image/png', 'png-bytes')
    const { dataUrl } = await convertImageToDataUrl('https://example.com/a.png')
    expect(dataUrl.startsWith('data:image/png')).toBe(true)
  })

  test('rejects a 404', async () => {
    stubFetch(404, 'text/html', '<h1>Not found</h1>')
    await expect(convertImageToDataUrl('https://example.com/a.png')).rejects.toThrow()
  })

  test('rejects a 404 even when it claims to be an image', async () => {
    stubFetch(404, 'image/png', 'png-bytes')
    await expect(convertImageToDataUrl('https://example.com/a.png')).rejects.toThrow()
  })

  test('rejects a 200 that is not an image', async () => {
    stubFetch(200, 'text/html; charset=utf-8', '<p>Sign in to continue</p>')
    await expect(convertImageToDataUrl('https://example.com/a.png')).rejects.toThrow()
  })
})

describe('materializeImportedHtmlImages', () => {
  test('keeps the original src when the image request returns an error page', async () => {
    const requested = stubFetch(404, 'text/html', '<h1>Not found</h1>')
    const html = await materializeImportedHtmlImages('<p><img src="cover.jpg"></p>', 'https://example.com/blog/post/')
    expect(requested).toEqual(['https://example.com/blog/post/cover.jpg'])
    expect(html).toBe('<p><img src="cover.jpg"></p>')
  })
})
