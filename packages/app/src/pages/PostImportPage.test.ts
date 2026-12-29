// PP-0192: submitting without an address says so, and the address is trimmed before the import.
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

const imported: string[] = []
let failure: { status?: string; failedStep?: string; failureMessage?: string } = {}
mock.module('~/services/importPost/useImportPost', () => ({
  useImportPost: () => ({ importPost: async (url: string) => void imported.push(url), isLoading: false, ...failure }),
}))

const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router')
const { default: PostImportPage } = await import('./PostImportPage')

let root: ReturnType<typeof createRoot> | null = null
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
  imported.length = 0
  failure = {}
})

async function open() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root!.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/posts/import'] },
        React.createElement(PostImportPage),
      ),
    ),
  )
}
async function type(value: string) {
  const input = document.querySelector('input')!
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setValue.call(input, value)
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
}
const press = () => act(async () => document.querySelector('button')!.click())
const alertText = () => document.querySelector('[role="alert"]')?.textContent ?? null

test('Import with no address, or only spaces, says what is missing', async () => {
  await open()
  expect(alertText()).toBeNull()
  await press()
  expect(alertText()).toBe('Enter the address of the post.')

  await type('   ')
  expect(alertText()).toBeNull()
  await press()
  expect(alertText()).toBe('Enter the address of the post.')
  expect(imported).toEqual([])
})

test('Import sends the trimmed address once', async () => {
  await open()
  await type('  https://example.com/a ')
  await press()
  expect(imported).toEqual(['https://example.com/a'])
  expect(alertText()).toBeNull()
})

test('a failed fetch says what the server said, or else that the page couldn’t be fetched', async () => {
  const said = () => document.querySelector('[role="status"]')?.textContent
  failure = { status: 'failure', failedStep: 'fetch', failureMessage: 'Too many requests. Try again later.' }
  await open()
  expect(said()).toBe('Too many requests. Try again later.')
  act(() => root!.unmount())
  document.body.innerHTML = ''

  failure = { status: 'failure', failedStep: 'fetch' }
  await open()
  expect(said()).toBe('This page couldn’t be fetched. Nothing was saved.')
})
