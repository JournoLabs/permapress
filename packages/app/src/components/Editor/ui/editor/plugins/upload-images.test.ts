// G10-10: startImageUpload built its placeholder transaction before the FileReader ran and
// dispatched it from onload, so an edit made during the read threw a mismatched-transaction
// RangeError. It also read the file twice, and an image that failed to decode left its placeholder.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const w = dom.window as any
Object.assign(globalThis, {
  window: w, document: w.document, navigator: w.navigator, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement,
  DOMParser: w.DOMParser, getComputedStyle: w.getComputedStyle, MutationObserver: w.MutationObserver, FileReader: w.FileReader,
  requestAnimationFrame: (cb: any) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
})

// jsdom loads no images; this one decodes unless its src is marked bad.
let reads = 0
let decodes = 0
const realRead = w.FileReader.prototype.readAsDataURL
w.FileReader.prototype.readAsDataURL = function (this: any, blob: Blob) { reads++; return realRead.call(this, blob) }
class StubImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(value: string) { setTimeout(() => { decodes++; if (value.includes('image/x-bad')) this.onerror?.(); else this.onload?.() }, 5) }
}
Object.assign(globalThis, { Image: StubImage })

const toasts: string[] = []
mock.module('~/helpers/toast', () => ({
  outcomeToast: (t: string) => toasts.push(t),
  failureToast: (t: string) => toasts.push(t),
}))

const { Editor } = await import('@tiptap/core')
const { defaultExtensions } = await import('../extensions')
const { startImageUpload } = await import('./upload-images')

const editors: any[] = []
afterEach(() => { editors.splice(0).forEach((e) => e.destroy()); reads = 0; decodes = 0; toasts.length = 0 })

const editorWith = (content: string) => {
  const e = new Editor({ element: document.createElement('div'), extensions: defaultExtensions as any[], content, editable: true })
  editors.push(e)
  return e
}
// Until the upload has decoded its image and acted on it. A fixed wait is too short on a busy machine.
const settle = async () => {
  for (const end = Date.now() + 4000; decodes === 0 && Date.now() < end;) await Bun.sleep(5)
  await Bun.sleep(5)
}
const png = (type = 'image/png') => new w.File(['png-bytes'], 'a.png', { type })

test('typing while the file is read neither throws nor loses the image', async () => {
  const editor = editorWith('<p>one</p><p>two</p>')
  const errors: unknown[] = []
  dom.virtualConsole.on('jsdomError', (e: unknown) => errors.push(e))
  const onError = (e: unknown) => errors.push(e)
  process.on('uncaughtException', onError)

  startImageUpload(png(), editor.view, 5)
  editor.commands.insertContentAt(1, 'typed ')
  await settle()
  process.off('uncaughtException', onError)

  expect(errors).toEqual([])
  const html = editor.getHTML()
  expect(html).toContain('typed one')
  expect(html).toContain('<img src="data:image/png')
  expect(reads).toBe(1)
})

test('an image that does not decode removes its placeholder', async () => {
  const editor = editorWith('<p>one</p>')
  startImageUpload(png('image/x-bad'), editor.view, 4)
  expect(editor.view.dom.querySelector('.img-placeholder')).not.toBeNull()
  await settle()
  expect(editor.view.dom.querySelector('.img-placeholder')).toBeNull()
  expect(editor.getHTML()).not.toContain('<img')
})

test('an inserted image says it was added', async () => {
  const editor = editorWith('<p>one</p>')
  startImageUpload(png(), editor.view, 4)
  await settle()
  expect(editor.getHTML()).toContain('<img src="data:image/png')
  expect(toasts).toEqual(['Image added.'])
})

test('an image whose place was deleted while it was read is dropped without a toast', async () => {
  const editor = editorWith('<p>one</p><p>two</p>')
  startImageUpload(png(), editor.view, 4)
  editor.commands.setContent('<p>other</p>')
  await settle()
  expect(editor.getHTML()).not.toContain('<img')
  expect(toasts).toEqual([])
})
