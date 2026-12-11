// G21-03: overlapping saves of two switches. A failure puts back only its own switch, and one
// switch's answer never redraws another switch whose save is in flight.
import { expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const toasts: string[] = []
mock.module('~/helpers/toast', () => ({
  failureToast: (t: string) => toasts.push(`fail: ${t}`),
  undoAfterToast: ({ text }: { text: string }) => toasts.push(`ok: ${text}`),
}))

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { useSwitchSave } = await import('./useSwitchSave')

type S = { a: boolean; b: boolean }
type Flip = ReturnType<typeof useSwitchSave<S, keyof S & string>>

/** A server whose saves of `a` wait until the test settles them; saves of `b` answer at once. */
async function setup() {
  const server: S = { a: false, b: false }
  let settleA!: { resolve: () => void; reject: (e: Error) => void }
  const save = (key: keyof S, next: boolean): Promise<S> => {
    if (key === 'a') {
      return new Promise((resolve, reject) => {
        settleA = {
          resolve: () => {
            server.a = next
            resolve({ ...server })
          },
          reject,
        }
      })
    }
    server[key] = next
    return Promise.resolve({ ...server })
  }
  const shown: { value: S | null } = { value: null }
  let flip!: Flip
  const Harness = () => {
    const [v, setV] = React.useState<S | null>({ a: false, b: false })
    shown.value = v
    flip = useSwitchSave<S, keyof S & string>({ value: v, setValue: setV, save })
    return null
  }
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => {
    root.render(React.createElement(Harness))
  })
  return { server, shown, flip: () => flip, settleA: () => settleA, root }
}

test('a failed save of switch a leaves switch b as the server saved it', async () => {
  const { server, shown, flip, settleA, root } = await setup()
  let pA!: Promise<void>
  await act(async () => {
    pA = flip()({ key: 'a', next: true, label: 'A', done: 'A on' })
  })
  await act(async () => {
    await flip()({ key: 'b', next: true, label: 'B', done: 'B on' })
  })
  await act(async () => {
    settleA().reject(new Error('400'))
    await pA
  })

  expect(server).toEqual({ a: false, b: true })
  expect(shown.value).toEqual({ a: false, b: true })
  expect(toasts.at(-1)).toBe('fail: Couldn’t change A: 400. Nothing changed.')
  act(() => root.unmount())
})

test('switch b’s answer keeps switch a where it was flipped while a’s save is in flight', async () => {
  const { server, shown, flip, settleA, root } = await setup()
  let pA!: Promise<void>
  await act(async () => {
    pA = flip()({ key: 'a', next: true, label: 'A', done: 'A on' })
  })
  await act(async () => {
    await flip()({ key: 'b', next: true, label: 'B', done: 'B on' })
  })

  // The server still has a off, and b's answer says so; a's own save hasn't answered yet.
  expect(server).toEqual({ a: false, b: true })
  expect(shown.value).toEqual({ a: true, b: true })

  await act(async () => {
    settleA().resolve()
    await pA
  })
  expect(shown.value).toEqual({ a: true, b: true })
  act(() => root.unmount())
})
