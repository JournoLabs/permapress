// The guest's Plan: only an item that would publish lists what it would write.
import { afterEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { TestAnswer } from '~/helpers/testAnswer'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  // Radix dialogs and menus add their listeners through the global EventTarget.
  EventTarget: dom.window.EventTarget,
  NodeFilter: dom.window.NodeFilter,
  DOMParser: dom.window.DOMParser,
  CustomEvent: dom.window.CustomEvent,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { composeFeedMapTestPlan } = await import('~/helpers/feedMapTestPlan')
const { default: SamplePageGuest } = await import('./SamplePageGuest')

let root: ReturnType<typeof createRoot>
async function plan(answer: TestAnswer) {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const sources = [{ id: 'rss-title', kind: 'rssField' as const, label: 'title', value: 'The harbour that moved' }]
  await act(async () =>
    root.render(
      <SamplePageGuest
        open
        onOpenChange={() => undefined}
        mode="test"
        view="plan"
        onViewChange={() => undefined}
        model={null}
        plan={composeFeedMapTestPlan({ sources, mappings: [{ sourceId: 'rss-title', propertyName: 'title' }], answer })}
        status="ready"
        publicationName="Field Notes"
      />,
    ),
  )
  return document.body.textContent ?? ''
}
afterEach(() => act(() => root.unmount()))

test('an item that would publish lists its writes', async () => {
  expect(await plan({ kind: 'publish', reason: null })).toContain('Attestations')
})

test('a hold, a skip and a failure list nothing', async () => {
  for (const kind of ['hold', 'skip', 'fail'] as const) {
    const text = await plan({ kind, reason: 'The server’s sentence.' })
    expect(text).toContain(`Would ${kind}.`)
    expect(text).not.toContain('Attestations')
    expect(text).not.toContain('No bytes to upload')
    act(() => root.unmount())
  }
})
