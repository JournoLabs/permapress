// G06-06: convertImageToDataUrl rejects anything that isn't an image, and Bring-in keeps the
// original src instead of inlining an error page.
import { afterEach, describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser })

const { blobToDataUrl, convertImageToDataUrl } = await import('./image')
const { materializeImportedHtmlImages } = await import('./materializeImportedHtmlImages')

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

const stubFetch = (status: number, contentType: string, body: string) => {
  const requested: string[] = []
  globalThis.fetch = (async (url: string) => {
    requested.push(String(url))
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: new Headers({ 'content-type': contentType }),
      blob: async () => new Blob([body], { type: contentType }),
    }
  }) as unknown as typeof fetch
  return requested
}

describe('blobToDataUrl', () => {
  test('is the bytes under the blob\'s own type', async () => {
    expect(await blobToDataUrl(new Blob(['<svg/>'], { type: 'image/svg+xml' }))).toBe('data:image/svg+xml;base64,PHN2Zy8+')
  })

  test('a blob with no type is unnamed bytes, never text', async () => {
    expect(await blobToDataUrl(new Blob(['abc']))).toBe('data:application/octet-stream;base64,YWJj')
  })

  test('reads a blob larger than one call can spread', async () => {
    const bytes = new Uint8Array(300_000).map((_, i) => i % 251)
    const dataUrl = await blobToDataUrl(new Blob([bytes], { type: 'image/png' }))
    expect(Buffer.from(dataUrl.split(',')[1]!, 'base64').equals(Buffer.from(bytes))).toBe(true)
  })
})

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
