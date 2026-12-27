// Where React runs (the authoring app's previews), a mark's image that can't load gives way to the
// mark, and a cover to the drawn band. On the public pages, which are static, PublicLayout's script does it (mediaFailover.test.ts).
import { afterEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { default: Mark } = await import('./Mark')
const { HeadBand } = await import('./HeadBand')

const host = document.body.appendChild(document.createElement('div'))
const root = createRoot(host)
const render = async (el: React.ReactElement | null) => {
  await act(async () => root.render(el))
}
afterEach(() => render(null))

test('an image that fails gives way to the mark, and a new image is tried again', async () => {
  const mark = (imageUrl?: string) => <Mark kind="identity" name="Ana Ruiz" accent="#0d7e57" size={64} imageUrl={imageUrl} />
  await render(mark())
  const bare = host.innerHTML

  await render(mark('https://example.com/a.png'))
  await act(async () => {
    host.querySelector('img')!.dispatchEvent(new dom.window.Event('error'))
  })
  expect(host.innerHTML).toBe(bare)

  await render(mark('https://example.com/b.png'))
  expect(host.querySelector('img')?.getAttribute('src')).toBe('https://example.com/b.png')
})

test('a cover that fails gives way to the drawn band, and a new cover is tried again', async () => {
  const band = (coverUrl: string | null) => (
    <HeadBand kind="portfolio" seed={{ seedUid: `0x${'a'.repeat(64)}`, data: {} }} accent="#0d7e57" coverUrl={coverUrl} />
  )
  await render(band(null))
  const bare = host.innerHTML

  await render(band('https://example.com/a.jpg'))
  await act(async () => {
    host.querySelector('img')!.dispatchEvent(new dom.window.Event('error'))
  })
  expect(host.innerHTML).toBe(bare)

  await render(band('https://example.com/b.jpg'))
  expect(host.querySelector('img')?.getAttribute('src')).toBe('https://example.com/b.jpg')
})
