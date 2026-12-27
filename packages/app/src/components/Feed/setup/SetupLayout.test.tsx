// What a test's fix points at: a map row, an author, and the verbs that wait for the test.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedMapStepId } from '~/helpers/feedMapSteps'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  requestAnimationFrame: (fn: () => void) => (fn(), 0),
  cancelAnimationFrame: () => {},
  IS_REACT_ACT_ENVIRONMENT: true,
})
mock.module('~/support/SupportSessionContext', () => ({ useSupportSession: () => ({ active: false }) }))
mock.module('~/components/Identity/IdentityAvatar', () => ({ IdentityAvatar: () => null }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: SetupLayout } = await import('./SetupLayout')
const { default: AuthorsSection } = await import('../AuthorsSection')
const { default: CommitRow } = await import('../CommitRow')

let root: ReturnType<typeof createRoot>
let scrolled: Element[]
beforeEach(() => {
  scrolled = []
  dom.window.Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this)
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})
const draw = (node: React.ReactNode) => act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>))
const button = (name: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent === name) as HTMLButtonElement

const layout = (current: FeedMapStepId, over: Partial<React.ComponentProps<typeof SetupLayout>> = {}) => (
  <SetupLayout
    title="From a feed"
    verbs={null}
    tab="setup"
    onTab={() => {}}
    itemsWaiting={0}
    steps={(['shape', 'publish'] as const).map((id) => ({ id, name: id, fact: '', open: true, waiting: 0 }))}
    current={current}
    onStep={() => {}}
    settings={
      <fieldset disabled>
        {current === 'shape' ? ['title', 'slug'].map((f) => <div key={f} data-property-name={f} />) : null}
      </fieldset>
    }
    preview={<p data-map-field="slug">the post</p>}
    items={null}
    {...over}
  />
)
const flagged = () => Array.from(document.querySelectorAll('[data-flagged]')).map((el) => el.getAttribute('data-property-name'))

test('a fix marks its map row once its step is open, until another replaces it', async () => {
  await draw(layout('publish'))
  await draw(layout('shape', { focusRow: { field: 'slug', token: 1 } }))
  expect(flagged()).toEqual(['slug'])
  expect(scrolled.map((el) => el.getAttribute('data-property-name'))).toEqual(['slug'])
  await draw(layout('shape', { focusRow: { field: 'slug', token: 1 } }))
  expect(scrolled).toHaveLength(1)
  await draw(layout('shape', { focusRow: { field: 'title', token: 2 } }))
  expect(flagged()).toEqual(['title'])
  await draw(layout('shape', { focusRow: null }))
  expect(flagged()).toEqual([])
})

test('the note sits outside the settings, so it works while they are disabled', async () => {
  await draw(layout('shape', { note: <p id="note">back</p> }))
  expect(document.getElementById('note')!.closest('fieldset')).toBeNull()
  expect(document.getElementById('note')!.closest('.setup-settings')).not.toBeNull()
})

test('picking a row scrolls to the post only when the panels are stacked', async () => {
  await draw(layout('publish', { scrollToPost: 0 }))
  expect(scrolled).toEqual([])
  await draw(layout('publish', { scrollToPost: 1 }))
  expect(scrolled.map((el) => el.classList.contains('setup-post'))).toEqual([true])
  // Side by side: the post starts above the settings' end.
  document.querySelector('.setup-settings')!.getBoundingClientRect = () => ({ top: 0, bottom: 500 }) as DOMRect
  await draw(layout('publish', { scrollToPost: 2 }))
  expect(scrolled).toHaveLength(1)
})

const names = Array.from({ length: 14 }, (_, i) => `Writer ${String.fromCharCode(65 + i)}`)
const authors = (focusName: string | null) => (
  <AuthorsSection
    feedNames={names.map((value) => ({ value, items: 1 })) as never}
    heldNames={new Map()}
    entries={names.map((value) => ({ value, refs: ['0xada'] }))}
    onChange={() => {}}
    split={[]}
    onSplitChange={() => {}}
    unassigned={{ mode: 'hold' }}
    onUnassignedChange={() => {}}
    saved
    identities={[]}
    focusName={focusName}
  />
)

test('the author a fix is about is drawn past the fold and a search, scrolled to and marked', async () => {
  await draw(authors(null))
  expect(document.body.textContent).not.toContain('Writer K')
  await draw(authors(' writer  k'))
  const marked = document.querySelectorAll('li[data-flagged]')
  expect(marked).toHaveLength(1)
  expect(marked[0]!.textContent).toContain('Writer K')
  expect(scrolled).toEqual([marked[0]!])
  expect(document.body.textContent).toContain('Show all 14')
  const search = document.querySelector<HTMLInputElement>('input[type="search"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!.call(search, 'Writer B')
    search.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  expect(Array.from(document.querySelectorAll('li code')).map((el) => el.textContent)).toEqual(['Writer B', 'Writer K'])
})

const row = (over: Partial<React.ComponentProps<typeof CommitRow>>) => (
  <CommitRow
    needsPremium={false} premiumNeededFact={null} canPersist supportRunning={false} turnOnWithheld={null} turnOnHold={null}
    busy={false} pageSaved={false} canRunTest hasPipeline pipelineEnabled={false} persistWorking={null} chipLabel={null}
    saveFirst={null} unassignedFact={null} mapEmpty={false}
    onSave={() => {}} onRunTest={() => {}} onPause={() => {}} onTurnOn={() => {}} {...over}
  />
)

test('while testing, Save, Run test and Turn on wait', async () => {
  await draw(row({ testing: true }))
  expect(['Save', 'Testing…', 'Turn on'].map((name) => button(name).disabled)).toEqual([true, true, true])
})

test('a hold on Run test says why and leaves the others alone', async () => {
  await draw(row({ testHold: 'This site has no feed.' }))
  expect(['Save', 'Run test', 'Turn on'].map((name) => button(name).disabled)).toEqual([false, true, false])
  expect(document.getElementById(button('Run test').getAttribute('aria-describedby')!)!.textContent).toBe('This site has no feed.')
})
