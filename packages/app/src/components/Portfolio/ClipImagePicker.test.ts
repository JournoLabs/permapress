// Change image (0266): a GitHub profile's sheet offers the avatar and GitHub's fluid-icon, marks the
// avatar as the current image, and Done writes the logo square so the card contains it.
import { afterEach, expect, mock, test } from 'bun:test'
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

const React = await import('react')
const { act } = React

const AVATAR = new Uint8Array([1, 1, 1, 1])
const LOGO = new Uint8Array([2, 2, 2, 2])
const bytes: Record<string, Uint8Array<ArrayBuffer>> = { '/m/avatar': AVATAR, '/m/logo': LOGO }

const candidates = {
  state: 'ok',
  skipped: 14,
  candidates: [
    { imageUrl: '/m/avatar', source: 'og:image', icon: false, width: 460, height: 460 },
    { imageUrl: '/m/logo', source: 'fluid-icon', icon: true, width: 512, height: 512 },
  ],
}
const writes: Array<{ clipId: string; fields: unknown }> = []
let found: typeof candidates | null = candidates

mock.module('~/components/Portfolio/PortfolioClipRow', () => ({ ClipSlot: () => null }))
mock.module('~/helpers/propertySave', () => ({ clearProperty: async () => {} }))
mock.module('~/services/addPortfolioWork/addWorkDeps', () => ({
  fetchImageCandidates: async () => found,
  addWorkDeps: {
    fetchMedia: async (path: string) => new Blob([bytes[path]!], { type: 'image/png' }),
    write: async (clipId: string, fields: unknown) => {
      writes.push({ clipId, fields })
    },
  },
}))

let blobCount = 0
Object.assign(URL, { createObjectURL: () => `blob:tile-${++blobCount}`, revokeObjectURL: () => {} })
// The clip's image now: the avatar, as SDK 0.7.5 holds it.
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: string) =>
  input === 'blob:current' ? new Response(AVATAR) : realFetch(input)) as typeof fetch

const { createRoot } = await import('react-dom/client')
const { default: ClipImagePicker } = await import('./ClipImagePicker')

let root: ReturnType<typeof createRoot> | null = null
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  writes.length = 0
  found = candidates
})

function draw(imageValue: string | null) {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  root.render(
    React.createElement(ClipImagePicker, {
      clipId: 'c1',
      url: 'https://github.com/someone',
      kind: 'site',
      imageProperty: imageValue ? ({ value: imageValue } as never) : null,
      source: 'github.com',
      uploadInputId: 'clip-image-file',
    }),
  )
}

const button = (text: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes(text)) as HTMLButtonElement

async function press(el: HTMLElement) {
  await act(async () => {
    el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }))
  })
}

async function settle() {
  for (let i = 0; i < 5; i++) await act(async () => new Promise((r) => setTimeout(r, 0)))
}

test('nothing is fetched until Change image is pressed', async () => {
  let asked = 0
  found = new Proxy(candidates, {
    get(target, key) {
      if (key === 'candidates') asked += 1
      return target[key as keyof typeof target]
    },
  })
  await act(async () => draw('blob:current'))
  expect(asked).toBe(0)
  expect(button('Change image')).toBeTruthy()
})

test('a GitHub profile offers the avatar and the logo; picking the logo writes it square', async () => {
  await act(async () => draw('blob:current'))
  await press(button('Change image'))
  await settle()

  const tiles = Array.from(document.querySelectorAll('[aria-pressed]'))
  expect(tiles.map((t) => t.textContent)).toEqual([
    'Preview imageog:image · 460 × 460 · current · chosen when added',
    'Site iconfluid-icon · 512 × 512',
    'No imageInitials',
  ])
  expect(tiles.map((t) => t.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
  expect(document.body.textContent).toContain('14 smaller images skipped.')
  expect(document.querySelector('label[for="clip-image-file"]')?.textContent).toBe('Upload your own')

  await press(button('Site icon'))
  await press(button('Done'))
  await settle()

  expect(writes).toHaveLength(1)
  expect(writes[0]).toEqual({
    clipId: 'c1',
    fields: { text: { width: '512', height: '512' }, image: 'data:image/png;base64,AgICAg==' },
  })
  expect(button('Change image')).toBeTruthy()
})

test('Done without a new pick writes nothing', async () => {
  await act(async () => draw('blob:current'))
  await press(button('Change image'))
  await settle()
  await press(button('Done'))
  expect(writes).toHaveLength(0)
})

test('a page with nothing to offer says so', async () => {
  found = { state: 'ok', skipped: 0, candidates: [] }
  await act(async () => draw(null))
  await press(button('Change image'))
  await settle()
  expect(document.body.textContent).toContain('github.com offered no images to choose from.')
  expect(button('No image').getAttribute('aria-pressed')).toBe('true')
})
