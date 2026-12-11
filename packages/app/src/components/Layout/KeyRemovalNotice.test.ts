// 0301: the band's states. The hook is mocked; the copy comes from keyRemoval.ts.
import { beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'
import type { KeysToRemoveState } from '~/hooks/useKeysToRemove'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const MANAGED = '0x1234567890abcdef1234567890abcdef1234cdef'
let state: KeysToRemoveState
mock.module('~/hooks/useKeysToRemove', () => ({ useKeysToRemove: () => state }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: KeyRemovalNotice } = await import('./KeyRemovalNotice')

const KEY = {
  id: 1,
  managedAddress: MANAGED,
  sessionKeyAddress: '0x00000000000000000000000000000000000000dd',
  authorizationUid: '0x' + 'e'.repeat(64),
  expiresAt: '2027-01-30T12:00:00+00:00',
  checked: true,
}

beforeEach(() => {
  state = { keys: [KEY], connectedManaged: MANAGED, busy: false, outcome: null, remove: async () => {} }
})

async function render(): Promise<HTMLElement> {
  const host = document.createElement('div')
  document.body.replaceChildren(host)
  await act(async () => createRoot(host).render(React.createElement(KeyRemovalNotice)))
  return host
}

const button = (host: HTMLElement) => host.querySelector('button')

test('nothing with no keys', async () => {
  state.keys = []
  expect((await render()).innerHTML).toBe('')
})

test('heading, body and Remove key on the account that holds it', async () => {
  const host = await render()
  expect(host.textContent).toContain('Remove PermaPress’s old Auto-publish key')
  expect(host.textContent).toContain('expires on 30 January 2027')
  expect(button(host)?.textContent).toBe('Remove key')
})

test('another account: the account named and no button', async () => {
  state.connectedManaged = '0x9999999999999999999999999999999999999999'
  const host = await render()
  expect(host.textContent).toContain('This key is on account 0x1234…cdef.')
  expect(button(host)).toBeNull()
})

test('no button while the account resolves', async () => {
  state.connectedManaged = undefined
  expect(button(await render())).toBeNull()
})

test('busy label', async () => {
  state.busy = true
  const b = button(await render())
  expect(b?.textContent).toBe('Removing key…')
  expect(b?.disabled).toBe(true)
})

test('the done line once the keys are gone', async () => {
  state.keys = []
  state.outcome = { kind: 'done' }
  const host = await render()
  expect(host.querySelector('[role="status"]')?.textContent).toBe('The old key is off your account.')
  expect(button(host)).toBeNull()
})

test('the button calls remove', async () => {
  let calls = 0
  state.remove = async () => {
    calls += 1
  }
  const host = await render()
  await act(async () => button(host)?.click())
  expect(calls).toBe(1)
})

test('nothing is seal blue or press fuchsia', async () => {
  const host = await render()
  const classes = [...host.querySelectorAll('*')].map((el) => el.className).join(' ')
  expect(classes).not.toMatch(/seal|bg-press|text-press/)
})
