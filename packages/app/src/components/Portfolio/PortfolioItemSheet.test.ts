// G13-04: when an open draft clip gets its uid (Publish lands), the sheet's forms stay mounted, so
// the field being typed in keeps focus and its value.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
const { Field } = await import('react-final-form')

const facts = {
  title: 'A clip',
  facts: [],
  imageProperty: undefined,
  kind: 'page',
  copy: '',
  savedAt: '',
  run: undefined,
  file: undefined,
  url: 'https://example.com/a',
  state: 'Link only',
  post: undefined,
  source: 'example.com',
}

let removeImage: (() => void) | undefined
const imageRemovedFrom: unknown[] = []
mock.module('~/helpers/portfolioGallery', () => ({ clipImageRemoved: async (section: unknown) => imageRemovedFrom.push(section) }))
mock.module('@seedprotocol/react', () => ({ SeedImage: () => null }))
mock.module('~/components/Portfolio/PortfolioClipRow', () => ({
  ClipFactsLine: () => null,
  useClipFacts: () => facts,
}))
mock.module('~/components/Form/FormField', () => ({
  default: ({ fieldName, onImageRemoved }: { fieldName: string; onImageRemoved?: () => void }) => {
    if (onImageRemoved) removeImage = onImageRemoved
    return React.createElement(Field, { name: fieldName, component: 'input', id: fieldName })
  },
}))
mock.module('~/components/Portfolio/ClipImagePicker', () => ({ default: () => null }))
mock.module('~/helpers/portfolioStore', () => ({ portfolioStore: {}, itemValue: () => undefined }))
mock.module('~/helpers/createPortfolio', () => ({ moveToSection: async () => true, removeFromPortfolio: async () => true }))
mock.module('~/hooks/usePortfolio', () => ({ useSectionClips: () => ({ clips: [] }) }))
mock.module('~/services/addPortfolioWork/useTakeCopy', () => ({
  savedCopyPath: () => '/copy',
  useTakeCopy: () => ({ take: async () => {}, fetching: false, canFetch: false }),
}))

const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: PortfolioItemSheet } = await import('./PortfolioItemSheet')

let root: ReturnType<typeof createRoot> | null = null
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

test('a draft clip that gets its uid keeps the open field', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  const portfolio = { seedLocalId: 'p1' }
  const draw = (clip: Record<string, unknown>) =>
    root!.render(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(PortfolioItemSheet, {
          titleId: 't',
          portfolio: portfolio as never,
          clip: clip as never,
          section: undefined,
          sections: [],
          featuredIds: [],
          onClose: () => {},
          onMoved: () => {},
        }),
      ),
    )

  await act(async () => draw({ seedLocalId: 'c1', note: 'First' }))
  const note = document.getElementById('clip-note') as HTMLInputElement
  expect(note.value).toBe('First')
  await act(async () => note.focus())

  // Publish lands: the same clip, now with a uid. PortfolioManage keeps the sheet (keyed by local id).
  await act(async () => draw({ seedLocalId: 'c1', seedUid: '0xc1', note: 'First' }))

  expect(document.getElementById('clip-note')).toBe(note)
  expect(document.activeElement).toBe(note)
})

// PP-0190: a Gallery needs an image on every item (0340).
test('removing the image in the Image field reports the clip’s section', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  const section = { seedLocalId: 's1' }
  await act(async () =>
    root!.render(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(PortfolioItemSheet, {
          titleId: 't',
          portfolio: { seedLocalId: 'p1' } as never,
          clip: { seedLocalId: 'c1' } as never,
          section: section as never,
          sections: [section] as never,
          featuredIds: [],
          onClose: () => {},
          onMoved: () => {},
        }),
      ),
    ),
  )
  removeImage!()
  expect(imageRemovedFrom).toEqual([section])
})
