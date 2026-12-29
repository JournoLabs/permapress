// When the sign-in code loads after the app: where the button goes, and what Sign in does meanwhile.
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  sessionStorage: dom.window.sessionStorage,
  HTMLElement: dom.window.HTMLElement,
  HTMLIFrameElement: dom.window.HTMLIFrameElement,
  Element: dom.window.Element,
  Node: dom.window.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act, StrictMode } = React
const { createPortal } = await import('react-dom')
const { createRoot } = await import('react-dom/client')
const { signIn, signOut, useSigningIn, SIGN_IN_TITLE } = await import('~/wallet')
const { getWalletState, registerWalletHost, resetWalletState, setWalletState } = await import('./store')
const { WalletButton } = await import('./WalletButton')
const { WalletHost } = await import('./WalletHost')
type WalletHostProps = Parameters<typeof WalletHost>[0]
type LoadedHost = Awaited<ReturnType<NonNullable<WalletHostProps['load']>>>['default']

const session = { kind: 'seed-account', address: '0xada' } as never

/** What the stand-in host does. */
let asked: string[] = []
let answer: (title: string) => Promise<boolean>
let arrivesAs: Parameters<typeof setWalletState>[0]
let breaks = false
const StandIn: LoadedHost = ({ mark }) => {
  if (breaks) throw new Error('the host broke')
  React.useLayoutEffect(() => setWalletState(arrivesAs), [])
  React.useLayoutEffect(
    () =>
      registerWalletHost({
        signIn: (title) => {
          asked.push(title)
          return answer(title)
        },
        signOut: async () => void asked.push('sign out'),
      }),
    [],
  )
  return mark && createPortal(<button type="button">connect</button>, mark)
}

/** Each load waits here until the test settles it. */
let loads: { arrive(): void; fail(): void }[] = []
const load = () =>
  new Promise<{ default: LoadedHost }>((resolve, reject) => {
    loads.push({ arrive: () => resolve({ default: StandIn }), fail: () => reject(new Error('offline')) })
  })

let mounts = 0
const Page = () => {
  React.useEffect(() => void (mounts += 1), [])
  return <p>{useSigningIn() ? 'signing in' : 'idle'}</p>
}
type Shell = 'app' | 'claim' | null
const Tree = ({ shell }: { shell: Shell }) => (
  <>
    <Page />
    {shell && (
      <header key={shell} id={shell}>
        <WalletButton />
      </header>
    )}
    <WalletHost load={load} />
  </>
)
let root: ReturnType<typeof createRoot>
const draw = (shell: Shell = 'app') => act(async () => root.render(<Tree shell={shell} />))
const arrive = (n = loads.length - 1) => act(async () => loads[n].arrive())
const fail = (n = loads.length - 1) => act(async () => loads[n].fail())
const buttons = (within = '') => [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)]
/** `signIn`'s answer once it has one. */
const press = async (title?: string) => {
  const outcome: { value?: boolean } = {}
  await act(async () => void signIn(title).then((value) => (outcome.value = value)))
  return outcome
}
const warn = console.warn
const error = console.error

beforeEach(() => {
  sessionStorage.clear()
  resetWalletState()
  asked = []
  loads = []
  mounts = 0
  breaks = false
  answer = async () => true
  arrivesAs = { status: 'signed-out', session: null }
  document.body.innerHTML = ''
  root = createRoot(document.body.appendChild(document.createElement('div')))
  console.warn = mock(() => {})
})
afterEach(async () => {
  await act(async () => root.unmount())
  console.warn = warn
  console.error = error
})

test('the app is drawn before the host arrives, and isn’t mounted again when it does', async () => {
  await draw()
  expect(document.body.textContent).toContain('idle')
  expect(getWalletState().status).toBe('restoring')
  await arrive()
  expect(getWalletState().status).toBe('signed-out')
  expect(mounts).toBe(1)
})

test('the pill holds the button’s place until the host draws it there', async () => {
  await draw()
  expect(buttons('#app')).toHaveLength(1)
  expect(buttons('#app')[0].disabled).toBe(true)
  expect(buttons('#app')[0].className).toBe('imprint-connect')
  await arrive()
  expect(buttons('#app').map((b) => b.textContent)).toEqual(['connect'])
})

test('the button moves when the shell changes, and a page without a mark has none', async () => {
  await draw('app')
  await arrive()
  await draw('claim')
  expect(buttons().map((b) => b.closest('header')?.id)).toEqual(['claim'])
  await draw(null)
  expect(buttons()).toHaveLength(0)
  await draw('app')
  expect(buttons().map((b) => b.closest('header')?.id)).toEqual(['app'])
})

test('Sign in pressed before the host is ready waits for it', async () => {
  await draw()
  const pressed = await press('Sign in to publish')
  expect(document.body.textContent).toContain('signing in')
  expect(pressed.value).toBeUndefined()
  expect(loads).toHaveLength(1)
  await arrive()
  expect(asked).toEqual(['Sign in to publish'])
  expect(pressed.value).toBe(true)
  expect(document.body.textContent).toContain('idle')
})

test('Sign in names Seed unless told otherwise, and answers false when the author closes it', async () => {
  answer = async () => false
  await draw()
  await arrive()
  expect((await press()).value).toBe(false)
  expect(asked).toEqual([SIGN_IN_TITLE])
})

test('a second press while sign-in is open doesn’t open another', async () => {
  let close = (_: boolean) => {}
  answer = () => new Promise((resolve) => (close = resolve))
  await draw()
  const first = await press()
  const second = await press()
  await arrive()
  expect(asked).toHaveLength(1)
  await act(async () => close(true))
  expect([first.value, second.value]).toEqual([true, true])
  await press()
  expect(asked).toHaveLength(2)
})

test('an early press doesn’t ask someone to sign in whose session comes back', async () => {
  arrivesAs = { status: 'restoring', session: null }
  await draw()
  const pressed = await press()
  await arrive()
  expect(asked).toEqual([])
  await act(async () => setWalletState({ status: 'signed-in', session }))
  expect(pressed.value).toBe(true)
  expect(asked).toEqual([])
})

test('an early press asks once there was no session to bring back', async () => {
  arrivesAs = { status: 'restoring', session: null }
  await draw()
  const pressed = await press()
  await arrive()
  await act(async () => setWalletState({ status: 'signed-out', session: null }))
  expect(asked).toHaveLength(1)
  expect(pressed.value).toBe(true)
})

test('an early press stops waiting for a session that is slow to come back', async () => {
  arrivesAs = { status: 'restoring', session: null }
  await draw()
  const pressed = await press()
  await arrive()
  expect(asked).toEqual([])
  await act(() => new Promise<void>((done) => setTimeout(done, 3100)))
  expect(asked).toHaveLength(1)
  expect(pressed.value).toBe(true)
})

test('a failed load leaves the app signed out, and the button loads again', async () => {
  await draw()
  await fail()
  expect(getWalletState()).toEqual({ status: 'signed-out', session: null })
  expect(document.body.textContent).toContain('idle')
  const [button] = buttons('#app')
  expect(button.textContent).toBe('Sign in with Seed')
  expect(button.disabled).toBe(false)
  await act(async () => button.click())
  expect(loads).toHaveLength(2)
  expect(buttons('#app')[0].disabled).toBe(true)
  await arrive()
  expect(asked).toEqual([SIGN_IN_TITLE])
  expect(buttons('#app').map((b) => b.textContent)).toEqual(['connect'])
})

test('a press that waited on a failed load starts another, and answers false when that fails too', async () => {
  await draw()
  const pressed = await press()
  await fail()
  expect(loads).toHaveLength(2)
  expect(pressed.value).toBeUndefined()
  await fail()
  expect(pressed.value).toBe(false)
  expect(loads).toHaveLength(2)
  await press()
  expect(loads).toHaveLength(3)
})

test('a host that breaks while drawing leaves the app standing and signed out', async () => {
  breaks = true
  console.error = () => {}
  await draw()
  await arrive()
  expect(document.body.textContent).toContain('idle')
  expect(getWalletState().status).toBe('signed-out')
  breaks = false
  await press()
  await arrive()
  expect(asked).toHaveLength(1)
  expect(mounts).toBe(1)
})

test('unmounting clears the session and answers a sign-in left open', async () => {
  arrivesAs = { status: 'signed-in', session }
  answer = () => new Promise(() => {})
  await draw()
  await arrive()
  expect(getWalletState().session).not.toBeNull()
  const open = await press()
  await act(async () => root.render(null))
  expect(getWalletState()).toEqual({ status: 'restoring', session: null })
  expect(open.value).toBe(false)
  // Start fresh mounts the app again.
  answer = async () => true
  await draw()
  await arrive()
  expect((await press()).value).toBe(true)
})

test('unmounting before the host arrives answers a waiting press, and the late host changes nothing', async () => {
  await draw()
  const pressed = await press()
  await act(async () => root.render(null))
  expect(pressed.value).toBe(false)
  await fail()
  expect(getWalletState().status).toBe('restoring')
})

test('an early press works in StrictMode, which mounts everything twice', async () => {
  await act(async () =>
    root.render(
      <StrictMode>
        <Tree shell="app" />
      </StrictMode>,
    ),
  )
  const pressed = await press()
  await act(async () => loads.forEach((l) => l.arrive()))
  expect(asked).toHaveLength(1)
  expect(pressed.value).toBe(true)
})

test('signOut goes to the host', async () => {
  await draw()
  await arrive()
  await act(() => signOut())
  expect(asked).toEqual(['sign out'])
})

test('with no host on the page, Sign in answers false', async () => {
  expect((await press()).value).toBe(false)
})
