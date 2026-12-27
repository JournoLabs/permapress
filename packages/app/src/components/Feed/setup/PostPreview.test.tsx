// The preview: what a test says of its item, the part behind it, and the post's three views.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { SamplePreviewModel } from '~/helpers/feedMapSamplePreview'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  NodeFilter: dom.window.NodeFilter,
  DOMParser: dom.window.DOMParser,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: PostPreview } = await import('./PostPreview')
type Props = React.ComponentProps<typeof PostPreview>

const model: SamplePreviewModel = {
  storedHtml: '<p>The river keeps <em>things</em>.</p>',
  sampleUrl: '',
  imagesAtPublisher: false,
  read: '1 min read',
  bag: {},
  post: { title: 'What the river keeps', summary: 'A year on the bank.', feature: '', byline: ['Ada Reyes'] },
}
const xml = '<item><title>What the river keeps</title></item>'

let root: ReturnType<typeof createRoot>
const draw = (over: Partial<Props> = {}) =>
  act(async () =>
    root.render(
      <PostPreview model={model} itemTitle="What the river keeps" itemIndex={0} itemCount={3} publicationName="Field Notes" itemXml={xml} {...over} />,
    ),
  )
const button = (name: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent === name) as HTMLButtonElement | undefined
const press = (name: string) => act(async () => button(name)!.click())
const flagged = () => Array.from(document.querySelectorAll('[data-flagged]')).map((el) => el.getAttribute('data-map-field'))
const text = () => document.body.textContent ?? ''

beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

test('Post, HTML and Feed item are there without a test', async () => {
  await draw()
  expect(['Post', 'HTML', 'Feed item'].map((name) => button(name)!.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
})

test('HTML shows the stored html as text', async () => {
  await draw()
  await press('HTML')
  expect(button('HTML')!.getAttribute('aria-pressed')).toBe('true')
  expect(text()).toContain('The html this post would store.')
  expect(document.querySelector('pre')!.textContent).toBe(model.storedHtml)
  expect(document.querySelector('pre em')).toBeNull()
})

test('HTML says when nothing fills it', async () => {
  await draw({ model: { ...model, storedHtml: '' } })
  await press('HTML')
  expect(text()).toContain('Nothing fills the body yet.')
})

test('Feed item shows what the feed sends, and stays open for the next item', async () => {
  await draw()
  await press('Feed item')
  expect(text()).toContain('The item as the feed sends it.')
  expect(document.querySelector('pre')!.textContent).toBe(xml)
  await draw({ itemIndex: 1, itemXml: '<item/>' })
  expect(document.querySelector('pre')!.textContent).toBe('<item/>')
})

test('without the item’s xml there is no Feed item, and that view falls back to the post', async () => {
  await draw()
  await press('Feed item')
  await draw({ itemXml: null })
  expect(button('Feed item')).toBeUndefined()
  expect(button('Post')!.getAttribute('aria-pressed')).toBe('true')
  expect(document.querySelector('[data-map-field="title"]')).not.toBeNull()
})

test('a test’s answer is said under the arrows, with its icon', async () => {
  await draw({ answer: { kind: 'publish', line: 'Would publish as shown here.' } })
  const strip = document.querySelector('[data-answer]')!
  expect(strip.textContent).toBe('Would publish as shown here.')
  expect(strip.querySelector('svg')).not.toBeNull()
  await draw({ answer: { kind: null, line: 'Testing this item…' } })
  expect(document.querySelector('[data-answer]')!.textContent).toBe('Testing this item…')
  expect(document.querySelector('[data-answer] svg')).toBeNull()
  await draw()
  expect(document.querySelector('[data-answer]')).toBeNull()
})

test('the part behind a hold is marked, through hovers, and the mark follows the field', async () => {
  await draw({ markedField: 'authors' })
  expect(new Set(flagged())).toEqual(new Set(['authors']))
  const part = document.querySelector('[data-map-field="authors"]')!
  part.setAttribute('data-linked', '')
  part.removeAttribute('data-linked')
  expect(part.hasAttribute('data-flagged')).toBe(true)
  await draw({ markedField: 'html' })
  expect(new Set(flagged())).toEqual(new Set(['html']))
  await press('HTML')
  await press('Post')
  expect(new Set(flagged())).toEqual(new Set(['html']))
  await draw({ markedField: 'slug' })
  expect(flagged()).toEqual([])
  await draw({ markedField: null })
  expect(flagged()).toEqual([])
})

test('a skipped item’s post is dimmed and its answer isn’t', async () => {
  await draw({ dimmed: true, answer: { kind: 'skip', line: 'Would skip.' } })
  const dim = document.querySelector('[data-dimmed]')!
  expect(dim.querySelector('[data-map-field="title"]')).not.toBeNull()
  expect(dim.querySelector('[data-answer]')).toBeNull()
})
