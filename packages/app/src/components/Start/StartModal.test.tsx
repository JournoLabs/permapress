// Start's New post: a create that fails says so under its step, and one that works closes Start.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  localStorage: dom.window.localStorage,
  sessionStorage: dom.window.sessionStorage,
  HTMLElement: dom.window.HTMLElement,
  HTMLInputElement: dom.window.HTMLInputElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  // Radix dialogs and menus add their listeners through the global EventTarget.
  EventTarget: dom.window.EventTarget,
  NodeFilter: dom.window.NodeFilter,
  CustomEvent: dom.window.CustomEvent,
  MutationObserver: dom.window.MutationObserver,
  getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  IS_REACT_ACT_ENVIRONMENT: true,
})

/** Seed's hook catches a failed create and resolves to nothing. */
let createItem: () => Promise<{ seedLocalId: string } | undefined>
const seedReact = await import('@seedprotocol/react')
mock.module('@seedprotocol/react', () => ({
  ...seedReact,
  useCreateItem: () => ({ createItem: () => createItem(), isLoading: false }),
}))
mock.module('~/wallet', () => ({
  useWalletStatus: () => 'disconnected',
  useWalletSession: () => null,
  signIn: async () => {},
}))
mock.module('~/helpers/easSync', () => ({ requestEasSync: async () => {}, useEasSyncInProgress: () => false }))
const { startStore, useStartStore } = await import('~/helpers/gettingStarted')
mock.module('~/hooks/useGettingStarted', () => ({
  useGettingStarted: () => {
    const store = useStartStore()
    return {
      store,
      path: store.path,
      loaded: true,
      shown: true,
      feedOffered: false,
      steps: ['post', 'signin', 'publish'],
      isDone: () => false,
      hasPublished: false,
      connected: false,
      address: null,
      isPremium: false,
      draft: null,
      publishedPost: null,
    }
  },
}))

const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter, useLocation } = await import('react-router')
const { default: StartModal } = await import('./StartModal')

let path: string
const Where = () => {
  path = useLocation().pathname
  return null
}
const button = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === name)
const press = (name: string) => act(async () => button(name)!.click())
const alert = () => document.querySelector('[role="alert"]')

let root: ReturnType<typeof createRoot>
const warn = console.warn
beforeEach(async () => {
  console.warn = () => {}
  root = createRoot(document.body.appendChild(document.createElement('div')))
  startStore.markAutoOpened()
  startStore.setHowDone(true)
  startStore.setPath('write')
  startStore.open()
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={['/posts']}>
        <StartModal />
        <Where />
      </MemoryRouter>,
    ),
  )
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
  console.warn = warn
})

test('New post that fails says so under its step and leaves Start open', async () => {
  createItem = async () => undefined
  await press('New post')
  expect(alert()?.textContent).toBe('Couldn’t create a post. Try again.')
  expect(alert()?.closest('li')?.textContent).toContain('Write a post')
  expect(button('New post')?.disabled).toBe(false)
  expect(path).toBe('/posts')

  // The sentence is about writing one here, not about bringing one in.
  await act(async () => startStore.setPath('url'))
  expect(alert()).toBeNull()
})

test('New post opens the draft and closes Start', async () => {
  createItem = async () => ({ seedLocalId: 'a' })
  await press('New post')
  expect(path).toBe('/posts/a/edit')
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

test('every step’s button waits while the post is created', async () => {
  let finish = (_: undefined) => {}
  createItem = () => new Promise((resolve) => (finish = resolve))
  await press('New post')
  expect(button('Creating…')?.disabled).toBe(true)
  expect(button('Sign in')?.disabled).toBe(true)
  await act(async () => finish(undefined))
  expect(button('Sign in')?.disabled).toBe(false)
})
