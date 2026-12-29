// A title's full record ID on its manage page, with Copy ID.
import { afterEach, expect, test } from 'bun:test'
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

const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { default: RecordIdField } = await import('./RecordIdField')

const UID = `0x${'ab'.repeat(32)}`
const MIXED = `0x${'aB'.repeat(32)}`

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLElement
async function draw(seedUid?: string) {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root!.render(<RecordIdField seedUid={seedUid} />))
}
function clipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(dom.window.navigator, 'clipboard', { configurable: true, value: { writeText } })
}
const button = () => host.querySelector('button')!
const press = () => act(async () => button().click())
afterEach(() => {
  act(() => root?.unmount())
  host.remove()
})

test('shows the full ID and a Copy ID button', async () => {
  await draw(UID)
  expect(host.textContent).toContain(UID)
  expect(host.textContent).toContain('This title’s full record ID. A Reader on your own server asks for it.')
  expect(button().textContent).toBe('Copy ID')
  expect(button().getAttribute('aria-label')).toBeNull()
})

test('copies the lowercase ID and reads Copied', async () => {
  const written: string[] = []
  clipboard(async (text) => void written.push(text))
  await draw(MIXED)
  await press()
  expect(written).toEqual([UID])
  expect(button().textContent).toBe('Copied')
})

test('a refused clipboard leaves the button as it was and the ID selectable', async () => {
  let asked = 0
  clipboard(() => {
    asked += 1
    return Promise.reject(new Error('NotAllowedError'))
  })
  await draw(UID)
  await press()
  expect(asked).toBe(1)
  expect(button().textContent).toBe('Copy ID')
  const value = [...host.querySelectorAll('*')].find((el) => el.textContent === UID)!
  expect(value.closest('button')).toBeNull()
  expect(host.innerHTML).not.toContain('select-none')
})

test.each([undefined, '', 'NULL', `0x${'0'.repeat(64)}`, 'adaLocal01'])(
  'renders nothing for a title never published (%p)',
  async (seedUid) => {
    await draw(seedUid)
    expect(host.innerHTML).toBe('')
  },
)

test('nothing is seal blue', async () => {
  await draw(UID)
  const classes = [...host.querySelectorAll('*')].map((el) => el.getAttribute('class') ?? '').join(' ')
  expect(classes).not.toMatch(/seal|blue|sky/)
})
