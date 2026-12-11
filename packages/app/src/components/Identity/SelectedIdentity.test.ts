// G15-02: the author chip navigates inside the router (hash on desktop) instead of loading
// /identities/<id> as a document.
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
  MouseEvent: dom.window.MouseEvent,
  IS_REACT_ACT_ENVIRONMENT: true,
})

mock.module('~/components/Identity/IdentityAvatar', () => ({
  default: () => null,
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { createMemoryRouter, RouterProvider } = await import('react-router')
const { default: SelectedIdentity } = await import('./SelectedIdentity')

test('clicking the chip routes to the identity page', async () => {
  const router = createMemoryRouter(
    [
      {
        path: '/posts/:postId/edit',
        element: React.createElement(SelectedIdentity, {
          identityOption: { seedUid: '0xabc', seedLocalId: 'L1' } as never,
        }),
      },
      { path: '/identities/:identityId', element: React.createElement('p', null, 'identity page') },
    ],
    { initialEntries: ['/posts/P1/edit'] },
  )
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  await act(async () => root.render(React.createElement(RouterProvider, { router })))
  const link = host.querySelector('a')!
  await act(async () => {
    link.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
  })
  expect(router.state.location.pathname).toBe('/identities/0xabc')
  expect(host.textContent).toBe('identity page')
  act(() => root.unmount())
})
