// G08-10: getImageDataType missed svg data URLs, localhost, IP hosts, blob: URLs and long TLDs, so
// those posts got no feature image. G10-06: a feature-image fetch or an author lookup that threw
// rejected TipTap's save before it wrote html, so body edits were lost.
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, FileReader: dom.window.FileReader })

let findIdentity: () => Promise<unknown> = async () => ({ displayName: 'Ada' })
mock.module('@seedprotocol/sdk', () => ({
  Item: { find: () => findIdentity() },
  getCorrectId: (id: string) => ({ localId: id, uid: undefined }),
  SEED_PROPERTY_REF_PREFIX: 'seed:property/',
}))

const { getImageDataType, featureImageFromSrc } = await import('./image')
const { postArchiveForSave } = await import('./postArchive')

const realFetch = globalThis.fetch
const realWarn = console.warn
afterEach(() => { globalThis.fetch = realFetch; console.warn = realWarn })

describe('getImageDataType', () => {
  test.each([
    ['data:image/svg+xml;base64,PHN2Zz4=', 'base64'],
    ['data:image/png;base64,iVBORw0KGgo=', 'base64'],
    ['http://localhost:8080/x.png', 'url'],
    ['http://127.0.0.1/x.png', 'url'],
    ['https://a.example.photography/x.jpg', 'url'],
    ['https://Example.COM/x.jpg', 'url'],
    ['blob:http://localhost/0b1c', 'url'],
    ['cat.png', null],
    ['data:text/html;base64,PHA+', null],
    ['javascript:alert(1)', null],
  ])('%s is %p', (src, type) => {
    expect(getImageDataType(src)).toBe(type as 'base64' | 'url' | null)
  })
})

describe('featureImageFromSrc', () => {
  test('a data URL is the feature image as it is', async () => {
    expect(await featureImageFromSrc('data:image/svg+xml;base64,PHN2Zz4=')).toBe('data:image/svg+xml;base64,PHN2Zz4=')
  })

  test('a fetch that throws (CORS, offline) gives undefined, not a rejection', async () => {
    console.warn = () => {}
    globalThis.fetch = (async () => { throw new TypeError('Failed to fetch') }) as unknown as typeof fetch
    expect(await featureImageFromSrc('https://example.com/a.png')).toBeUndefined()
  })

  test('a URL is fetched and inlined', async () => {
    globalThis.fetch = (async () => ({
      ok: true, status: 200, headers: new Headers({ 'content-type': 'image/png' }),
      blob: async () => new dom.window.Blob(['png'], { type: 'image/png' }),
    })) as unknown as typeof fetch
    expect((await featureImageFromSrc('http://localhost:8080/x.png'))?.startsWith('data:image/png')).toBe(true)
  })
})

describe('postArchiveForSave', () => {
  test('writes the body under the full head', async () => {
    findIdentity = async () => ({ displayName: 'Ada' })
    const html = await postArchiveForSave({ title: 'T', authors: ['id1'] }, '<p>body</p>')
    expect(html).toContain('<p>body</p>')
    expect(html).toContain('Ada')
  })

  test('an author lookup that throws still saves the body, under the title', async () => {
    console.warn = () => {}
    findIdentity = async () => { throw new Error('db closed') }
    const html = await postArchiveForSave({ title: 'T', authors: ['id1'] }, '<p>body</p>')
    expect(html).toContain('<p>body</p>')
    expect(html).toContain('T')
  })
})
