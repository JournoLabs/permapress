// PP-0191: a field's label names its input, the upload kinds' hidden file input included.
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

mock.module('@seedprotocol/react', () => ({ SeedImage: () => null }))
mock.module('@seedprotocol/sdk', () => ({ ItemProperty: class {} }))
mock.module('~/hooks/usePropertyWrite', () => ({
  usePropertyWrite: () => ({ write: async () => {}, saveError: null, property: null, createdPropertyRef: { current: null } }),
}))

const { createRoot } = await import('react-dom/client')
const { Form } = await import('react-final-form')
const { default: FormField } = await import('./FormField')

let root: ReturnType<typeof createRoot> | null = null
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

const file = { accept: 'application/pdf', acceptLabel: 'a PDF' }
for (const [inputType, id, type] of [
  ['text', 'thing', 'text'],
  ['imageUpload', 'thing-file', 'file'],
  ['fileUpload', 'thing-file', 'file'],
] as const) {
  test(`the label of a ${inputType} field names its input`, async () => {
    root = createRoot(document.body.appendChild(document.createElement('div')))
    const field = React.createElement(FormField, {
      modelName: 'Post',
      propertyName: 'thing',
      seedLocalId: 'seed-1',
      fieldName: 'thing',
      label: 'Thing',
      inputType,
      file,
    })
    await act(async () => root!.render(React.createElement(Form, { onSubmit: () => {}, render: () => field })))
    const control = document.querySelector('label')!.control as HTMLInputElement | null
    expect(control?.id).toBe(id)
    expect(control?.type).toBe(type)
  })
}
