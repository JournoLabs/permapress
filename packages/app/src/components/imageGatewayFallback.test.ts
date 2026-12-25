// G12-04, G15-08: a logo or portrait whose first gateway fails stays a SeedImage, so the next
// gateway can serve it; only a local file failing falls back to the mark.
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
  Event: dom.window.Event,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React

// What SeedImage draws first: a gateway URL, or the local file it found.
let firstSrc = 'https://gateway-one.example/tx'

mock.module('@seedprotocol/react', () => ({
  useItemProperty: ({ propertyName }: { propertyName: string }) => ({
    property:
      propertyName === 'logo' || propertyName === 'avatarImage'
        ? { propertyName, value: 'logo.png', seedLocalId: 'L1' }
        : { propertyName, value: 'Ada' },
  }),
  SeedImage: ({ onError }: { onError?: (e: unknown) => void }) =>
    React.createElement('img', { 'data-seed-image': '', src: firstSrc, onError }),
}))
// A list row's own cells read far more of Seed than its mark does.
mock.module('~/components/Page/SeedListRow', () => ({
  default: ({ mark }: { mark: React.ReactNode }) => mark,
  RowDate: () => null,
  RowMeta: () => null,
  SeedRowState: () => null,
  seedRowTime: () => null,
  useListRowItem: (_model: string, item: unknown) => item,
}))
mock.module('@seedprotocol/sdk', () => ({ getCorrectId: (id: string) => ({ localId: id, uid: undefined }) }))

const { createRoot } = await import('react-dom/client')
const { PublicationLogoThumbnail } = await import('~/components/Publication/PublicationLogoThumbnail')
const { IdentityAvatar } = await import('~/components/Identity/IdentityAvatar')
const { MemoryRouter } = await import('react-router')
const { default: NamedListItem } = await import('~/components/Page/NamedListItem')
const { seedImageRetriesGateway } = await import('~/helpers/image')

let root: ReturnType<typeof createRoot> | null = null
async function render(element: React.ReactElement) {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root!.render(element))
  return host
}
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  firstSrc = 'https://gateway-one.example/tx'
})

async function fail(host: HTMLElement) {
  const img = host.querySelector('img[data-seed-image]')!
  await act(async () => {
    img.dispatchEvent(new dom.window.Event('error'))
  })
}

const row = (model: 'Publication' | 'Portfolio') => () =>
  React.createElement(
    MemoryRouter,
    null,
    React.createElement(NamedListItem, { model, item: { seedLocalId: 'L1', name: 'The Ledger' } as never }),
  )

const elements = [
  ['the publication picker logo', () => React.createElement(PublicationLogoThumbnail, { seedLocalId: 'L1', label: 'The Ledger' })],
  ['the identity avatar', () => React.createElement(IdentityAvatar, { identityId: 'L1', width: 40, height: 40 })],
  ['a publication’s list row', row('Publication')],
  ['a portfolio’s list row', row('Portfolio')],
] as const

for (const [name, element] of elements) {
  test(`${name}: a gateway error leaves SeedImage to try the next gateway`, async () => {
    const host = await render(element())
    await fail(host)
    expect(host.querySelector('img[data-seed-image]')).not.toBeNull()
  })

  test(`${name}: a local file error falls back to the mark`, async () => {
    firstSrc = 'blob:http://localhost/local'
    const host = await render(element())
    await fail(host)
    expect(host.querySelector('img[data-seed-image]')).toBeNull()
    expect(host.textContent).not.toBe('')
  })
}

test('seedImageRetriesGateway reads the failing src', () => {
  expect(seedImageRetriesGateway({ currentTarget: { src: 'https://arweave.net/abc' } })).toBe(true)
  expect(seedImageRetriesGateway({ currentTarget: { src: 'blob:http://localhost/x' } })).toBe(false)
  expect(seedImageRetriesGateway({ currentTarget: { src: 'data:image/gif;base64,R0lG' } })).toBe(false)
})
