// Change image (0266): a GitHub profile's sheet offers the avatar and GitHub's fluid-icon, marks the
// avatar as the current image, and Done writes the logo square so the card contains it. Platform
// marks (0318) come first, even on a page that couldn't be read, and Choose an icon offers the rest.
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
let removals = 0
let writeFails = false

mock.module('~/components/Portfolio/PortfolioClipRow', () => ({ ClipSlot: () => null }))
mock.module('~/helpers/propertySave', () => ({ clearProperty: async () => {} }))
mock.module('~/services/addPortfolioWork/addWorkDeps', () => ({
  fetchImageCandidates: async () => found,
  addWorkDeps: {
    fetchMedia: async (path: string) => new Blob([bytes[path]!], { type: 'image/png' }),
    write: async (clipId: string, fields: unknown) => {
      if (writeFails) throw new Error('refused')
      writes.push({ clipId, fields })
    },
  },
}))

// The marks, by file name: the canvas is the browser's, so a rendered PNG here is the mark's URL.
const MARKS: Record<string, string> = {
  'github.svg': '/marks/github.svg',
  'linkedin.png': '/marks/linkedin.png',
  'bluesky.svg': '/marks/bluesky.svg',
  'mastodon.svg': '/marks/mastodon.svg',
  'dribbble.svg': '/marks/dribbble.svg',
}
const png = (src: string) => new Blob([new TextEncoder().encode(src)], { type: 'image/png' })
const real = { ...(await import('~/helpers/platformIcons')) }
mock.module('~/helpers/platformIcons', () => ({
  ...real,
  loadPlatformMarks: async () => MARKS,
  renderMarkPng: async (src: string) => png(src),
}))
const b64 = (src: string) => `data:image/png;base64,${btoa(src)}`

let blobCount = 0
Object.assign(URL, { createObjectURL: () => `blob:tile-${++blobCount}`, revokeObjectURL: () => {} })
// The clip's image now: the avatar, as SDK 0.7.5 holds it.
const realFetch = globalThis.fetch
globalThis.fetch = (async (input: string) =>
  input === 'blob:current'
    ? new Response(AVATAR)
    : input === 'blob:linkedin-icon'
      ? new Response(MARKS['linkedin.png'])
      : realFetch(input)) as typeof fetch

const { createRoot } = await import('react-dom/client')
const { default: ClipImagePicker } = await import('./ClipImagePicker')

let root: ReturnType<typeof createRoot> | null = null
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  writes.length = 0
  found = candidates
  removals = 0
  writeFails = false
})

function draw(imageValue: string | null, url = 'https://github.com/someone') {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  root.render(
    React.createElement(ClipImagePicker, {
      clipId: 'c1',
      url,
      kind: 'site',
      imageProperty: imageValue ? ({ value: imageValue } as never) : null,
      source: 'github.com',
      uploadInputId: 'clip-image-file',
      onImageRemoved: () => {
        removals += 1
      },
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
    'GitHubPlatform icon',
    'Preview imageog:image · 460 × 460 · current · chosen when added',
    'Site iconfluid-icon · 512 × 512',
    'No imageInitials',
  ])
  expect(tiles.map((t) => t.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false'])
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

// PP-0190: the section may be a Gallery, which needs an image on every item (0340).
test('No image reports the removal, even when the write after it fails; a new pick doesn’t', async () => {
  for (const fails of [false, true]) {
    writeFails = fails
    removals = 0
    await act(async () => draw('blob:current'))
    await press(button('Change image'))
    await settle()
    await press(button('No image'))
    await press(button('Done'))
    await settle()
    expect(removals).toBe(1)
    act(() => root?.unmount())
    document.body.innerHTML = ''
  }
  writeFails = false
  removals = 0
  await act(async () => draw('blob:current'))
  await press(button('Change image'))
  await settle()
  await press(button('Site icon'))
  await press(button('Done'))
  await settle()
  expect(removals).toBe(0)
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
  await act(async () => draw(null, 'https://example.com/someone'))
  await press(button('Change image'))
  await settle()
  expect(document.body.textContent).toContain('example.com offered no images to choose from.')
  expect(button('No image').getAttribute('aria-pressed')).toBe('true')
})

const tileTexts = () => Array.from(document.querySelectorAll('[aria-label="Images to choose from"] [aria-pressed]')).map((t) => t.textContent)

test('an unreadable LinkedIn profile still offers LinkedIn’s icon, first, and Done writes it square', async () => {
  found = { state: 'unreadable', skipped: 0, candidates: [] }
  await act(async () => draw(null, 'https://www.linkedin.com/in/someone'))
  await press(button('Change image'))
  await settle()

  expect(tileTexts()).toEqual(['LinkedInPlatform icon', 'No imageInitials · current'])
  expect(document.body.textContent).toContain('Couldn’t read linkedin.com, so it offers no images of its own.')
  expect(document.body.textContent).not.toContain('there’s nothing to choose')

  await press(button('LinkedIn'))
  await press(button('Done'))
  await settle()
  expect(writes).toEqual([
    { clipId: 'c1', fields: { text: { width: '512', height: '512' }, image: b64(MARKS['linkedin.png']!) } },
  ])
})

test('a LinkedIn icon already picked is marked current, and no Current image tile repeats it', async () => {
  found = { state: 'unreadable', skipped: 0, candidates: [] }
  await act(async () => draw('blob:linkedin-icon', 'https://www.linkedin.com/in/someone'))
  await press(button('Change image'))
  await settle()
  expect(tileTexts()).toEqual(['LinkedInPlatform icon · current', 'No imageInitials'])
  expect(button('LinkedIn').getAttribute('aria-pressed')).toBe('true')
  await press(button('Done'))
  expect(writes).toHaveLength(0)
})

test('a host not in the list offers no platform icon', async () => {
  found = { state: 'unreadable', skipped: 0, candidates: [] }
  await act(async () => draw(null, 'https://example.com/a'))
  await press(button('Change image'))
  await settle()
  expect(tileTexts()).toEqual(['No imageInitials · current'])
  expect(document.body.textContent).toContain('Couldn’t read example.com, so there’s nothing to choose.')
})

test('Choose an icon offers the other platforms’ marks and adds the pick to the strip', async () => {
  await act(async () => draw('blob:current'))
  await press(button('Change image'))
  await settle()

  const results = Array.from(document.querySelectorAll('[aria-label="Icons to choose from"] button'))
  // GitHub is already in the strip as the clip's platform.
  expect(results.map((b) => b.getAttribute('aria-label'))).toEqual([
    'LinkedIn icon',
    'Bluesky icon',
    'Mastodon icon',
    'Dribbble icon',
  ])

  await press(results[2] as HTMLElement)
  await settle()
  expect(tileTexts()[1]).toBe('MastodonPlatform icon')
  expect(button('Mastodon').getAttribute('aria-pressed')).toBe('true')
  expect(
    Array.from(document.querySelectorAll('[aria-label="Icons to choose from"] button')).map((b) => b.getAttribute('aria-label')),
  ).not.toContain('Mastodon icon')

  await press(button('Done'))
  await settle()
  expect(writes).toEqual([
    { clipId: 'c1', fields: { text: { width: '512', height: '512' }, image: b64(MARKS['mastodon.svg']!) } },
  ])
})

test('a mark is contained and centred inside an eighth of clear space on each side, never stretched', () => {
  // LinkedIn's black in is 840 × 779: its width fills the 384px inside the clear space.
  const r = real.markRect(840, 779, 512)
  expect(r.w).toBe(384)
  expect(r.h).toBeCloseTo(356.11, 2)
  expect(r.x).toBe(64)
  expect(r.y).toBeCloseTo((512 - r.h) / 2, 6)
  expect(real.markRect(74, 79, 512).h).toBe(384)
})
