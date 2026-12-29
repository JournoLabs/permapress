// A saved condition keeps showing its own field when the sample item doesn't have it.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { SourceNode } from '@seedprotocol/mapping'
import type { PublishWhen } from '~/helpers/feedMapWhen'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
dom.window.Element.prototype.scrollIntoView = () => {}
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  NodeFilter: dom.window.NodeFilter,
  CustomEvent: dom.window.CustomEvent,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
  cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
  ResizeObserver: class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
  IS_REACT_ACT_ENVIRONMENT: true,
})

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { default: WhenSection } = await import('./WhenSection')
const { default: WhichItemsStep } = await import('./setup/WhichItemsStep')

/** An item with no category. */
const SAMPLE: SourceNode[] = [
  { id: 'rss-title', kind: 'rssField', label: 'title', value: 'The case for paper' },
  { id: 'rss-creator', kind: 'rssField', label: 'dc:creator', value: 'Mara Chen' },
]
const WHEN: PublishWhen = {
  join: 'all',
  conditions: [
    { field: 'rss-category', op: 'is', value: 'News' },
    { field: 'rss-creator', op: 'is', value: 'Mara Chen' },
  ],
}

let root: ReturnType<typeof createRoot>
const draw = (node: React.ReactNode) => act(async () => root.render(node))
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

test('When shows a condition’s field that the sample item lacks', async () => {
  await draw(<WhenSection when={WHEN} sources={SAMPLE} onChange={() => undefined} />)
  const selects = [...document.querySelectorAll<HTMLSelectElement>('select[aria-label="Source field"]')]
  expect(selects.map((el) => el.selectedOptions[0]?.textContent)).toEqual(['category', 'dc:creator'])
  // A field the sample has is listed once, and one it lacks only where it is used.
  expect(selects.map((el) => [...el.options].map((option) => option.textContent))).toEqual([
    ['title', 'dc:creator', 'category'],
    ['title', 'dc:creator'],
  ])
})

test('Which items shows a condition’s field that the sample item lacks', async () => {
  await draw(<WhichItemsStep when={WHEN} sources={SAMPLE} feedItems={[SAMPLE]} onChange={() => undefined} />)
  const fields = [...document.querySelectorAll<HTMLButtonElement>('button[aria-label="Field"]')]
  expect(fields.map((el) => [el.textContent, el.hasAttribute('data-placeholder')])).toEqual([
    ['category', false],
    ['dc:creator', false],
  ])
})
