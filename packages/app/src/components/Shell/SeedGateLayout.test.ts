// G09-13: the gate gets a wrapper class, so SeedClientGate drops its inline 100vw × 100vh box.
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
  IS_REACT_ACT_ENVIRONMENT: true,
})

let gateProps: Record<string, unknown> | null = null
mock.module('@seedprotocol/react', () => ({
  SeedClientGate: (props: Record<string, unknown>) => {
    gateProps = props
    return null
  },
  useGlobalServiceStatus: () => ({ status: 'initializing', stopReason: undefined }),
}))
mock.module('~/helpers/startFresh', () => ({ startFreshRestarted: () => {} }))
mock.module('~/components/LoadingScreen', () => ({ default: () => null }))
mock.module('~/hooks/useIsClientReady', () => ({
  useClientInitError: () => null,
  useIsClientReady: () => false,
}))
mock.module('~/helpers/seedGatewayConfig', () => ({
  buildClientInitGateway: () => ({}),
}))
mock.module('~/helpers/chain', () => ({ getSeedChainConfig: () => ({}) }))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: SeedGateLayout } = await import('./SeedGateLayout')

test('passes a wrapper class instead of taking the inline viewport box', async () => {
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(React.createElement(SeedGateLayout)))
  const wrapper = String(gateProps?.wrapperClassName ?? '')
  expect(wrapper).toContain('relative')
  expect(wrapper).not.toMatch(/\bw-screen\b|100vw/)
  act(() => root.unmount())
})
