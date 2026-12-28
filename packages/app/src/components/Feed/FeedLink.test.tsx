// A feed's link back as drawn under its address (0345).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { FeedLink as Link } from '~/helpers/feedLinkApi'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})
const features = await import('~/helpers/features')
mock.module('~/helpers/features', () => ({ ...features, useFeature: () => false }))
mock.module('~/components/Handles/useHandles', () => ({ useHandles: () => ({ list: null }) }))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { default: FeedLink } = await import('./FeedLink')

const TITLE = `0x${'ab'.repeat(32)}`
const link: Link = {
  id: 1,
  feedUrl: 'https://mag.test/feed',
  publicationSeedUid: TITLE,
  site: 'mag.test',
  siteUrl: 'https://mag.test/',
  ownPage: null,
  namesMany: false,
  state: 'not_checked',
  passed: false,
  checkedAt: null,
  pages: [],
  error: null,
  passedAt: null,
  foundOn: null,
  phrase: 'permapress-ab12',
  phraseExpiresAt: '2027-01-03T12:00:00Z',
}
const identities = { rows: [], owned: [] } as unknown as React.ComponentProps<typeof FeedLink>['identities']

let root: ReturnType<typeof createRoot>
let host: HTMLElement
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})
const draw = (over: Partial<Link> = {}) =>
  act(async () =>
    root.render(
      <FeedLink
        feedLink={{ link: { ...link, ...over }, error: null, checking: false, check: async () => {}, reload: async () => {} }}
        identities={identities}
        publication={{ seedUid: TITLE, data: { name: 'The Mag' } }}
        publicationName="The Mag"
        busy={false}
      />,
    ),
  )
const said = () => host.textContent ?? ''
const press = (text: string) =>
  act(async () => [...host.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!.click())

test('it names the pages to link to, where the link goes, and the phrase', async () => {
  await draw()
  expect(said()).toContain('Link mag.test to your PermaPress page')
  expect(said()).toContain('home page or About page, or in a recent post, then check')
  expect(said()).toContain('The Mag')
  expect(host.querySelector('li')!.textContent).toContain('Copy')
  await press('Use a phrase in a post instead.')
  expect(said()).toContain('Publish a public post on mag.test containing this phrase')
  expect(said()).toContain('permapress-ab12')
})

test('a feed naming two authors leaves out posts, for the link and for the phrase', async () => {
  await draw({ namesMany: true, state: 'not_found', pages: ['https://mag.test/', 'https://mag.test/about', 'https://mag.test/about/'] })
  expect(said()).toContain('home page or About page, then check')
  expect(said()).toContain('a link in a post doesn’t count for it')
  expect(said()).toContain('No link to your PermaPress page on mag.test or mag.test/about.')
  expect(said()).not.toContain('recent post')
  expect(said()).not.toContain('newest posts')
  await press('Use a phrase instead.')
  expect(said()).toContain('Put this phrase on mag.test’s home page or About page')
})

test('an author’s own feed names their page', async () => {
  await draw({ ownPage: 'https://mag.test/author/ana/', namesMany: true })
  expect(said()).toContain('home page or About page, on mag.test/author/ana, then check')
})

test('a pass is ink, never seal blue, and stays through a later check', async () => {
  await draw({ passed: true, state: 'checking', foundOn: 'https://mag.test/about/', passedAt: '2026-12-27T12:00:00Z' })
  expect(said()).toContain('Linked · mag.test')
  expect(said()).toContain('Found on mag.test/about')
  expect(host.innerHTML).not.toContain('seal')
  expect(host.querySelector('button')).toBeNull()
})

test('a linked site that can’t be read now stays linked, and says so', async () => {
  await draw({ passed: true, state: 'failed', error: 'mag.test answered 503.', passedAt: '2026-12-27T12:00:00Z' })
  expect(said()).toContain('Linked · mag.test')
  expect(said()).toContain('The last check didn’t finish: mag.test answered 503.')
  expect(said()).not.toContain('Link mag.test to your PermaPress page')
})

test('a site that couldn’t be read says why', async () => {
  await draw({ state: 'failed', error: 'It answered 503.' })
  expect(said()).toContain('Couldn’t read mag.test: It answered 503.')
})
