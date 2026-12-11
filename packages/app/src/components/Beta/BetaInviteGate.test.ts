// G15-09: the invite gate's first failure shows the context's message (the server's reason, or
// "Enter your invite code." for an empty code), not a sentence of its own.
import { expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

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

mock.module('~/helpers/betaAccess', () => ({
  isBetaGateEnabled: () => true,
  readBetaToken: () => null,
  writeBetaToken: () => {},
  clearBetaToken: () => {},
  fetchBetaStatus: async () => ({ unlocked: true }),
  redeemBetaInvite: async () => {
    throw new Error('This invite code has already been used.')
  },
  getMarketingApplyUrl: () => 'https://example.com/#apply',
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { BetaAccessProvider, useBetaAccess } = await import('~/beta/BetaAccessContext')
const { default: BetaInviteGate } = await import('./BetaInviteGate')

/** Wired as BetaAccessLayout wires it. */
const Gate = () => {
  const { error, redeem } = useBetaAccess()
  return React.createElement(BetaInviteGate, { error, onRedeem: redeem })
}

async function submit(code: string) {
  const input = document.getElementById('beta-invite-code') as HTMLInputElement
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setValue.call(input, code)
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  })
  await act(async () => {
    document.querySelector('form')!.dispatchEvent(
      new dom.window.Event('submit', { bubbles: true, cancelable: true }),
    )
  })
}

const alertText = () => document.querySelector('[role="alert"]')?.textContent ?? null

test('the first failed submit shows the context message', async () => {
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => {
    root.render(React.createElement(BetaAccessProvider, null, React.createElement(Gate)))
  })

  await submit('')
  expect(alertText()).toBe('Enter your invite code.')

  await submit('USED-CODE')
  expect(alertText()).toBe('This invite code has already been used.')

  act(() => root.unmount())
})
