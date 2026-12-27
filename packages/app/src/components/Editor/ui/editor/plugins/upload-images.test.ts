// G10-10: startImageUpload built its placeholder transaction before the file was read and
// dispatched it afterwards, so an edit made during the read threw a mismatched-transaction
// RangeError. It also read the file twice, and an image that failed to decode left its placeholder.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const w = dom.window as any
Object.assign(globalThis, {
  window: w, document: w.document, navigator: w.navigator, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement,
  DOMParser: w.DOMParser, getComputedStyle: w.getComputedStyle, MutationObserver: w.MutationObserver,
  requestAnimationFrame: (cb: any) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
})

// jsdom loads no images; this one decodes unless its src is marked bad.
let reads = 0
let decodes = 0
class CountedFile extends File {
  override arrayBuffer() { reads++; return super.arrayBuffer() }
}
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
const png = (type = 'image/png') => new CountedFile(['png-bytes'], 'a.png', { type })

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

// Entry 19: the image went in at the position after the one asked for, so it split off a
// paragraph's first letter, and pasting over a last image deleted it and then threw.
const { defaultEditorProps } = await import('../props')
const { NodeSelection, Plugin } = await import('@tiptap/pm/state')

/** Runs until the file is read, then gives the body with the new image as [img]. */
const bodyAfter = async (editor: any) => {
  await settle()
  return editor.getHTML().replace(/<img src="data:image\/png[^>]*>/g, '[img]')
}
const paste = (editor: any, type = 'image/png') =>
  (defaultEditorProps.handlePaste as any)(editor.view, { clipboardData: { files: [png(type)] }, preventDefault() {} })
const drop = (editor: any, pos: number | null) => {
  editor.view.posAtCoords = () => (pos === null ? null : { pos, inside: -1 })
  return (defaultEditorProps.handleDrop as any)(editor.view, { dataTransfer: { files: [png()] }, preventDefault() {}, clientX: 0, clientY: 0 }, null, false)
}
const OLD = '<img src="https://example.com/old.png">'

for (const [where, content, pos, expected] of [
  ['the start of a paragraph', '<p>The story</p>', 1, '[img]<p>The story</p>'],
  ['the middle of a paragraph', '<p>The story</p>', 4, '<p>The</p>[img]<p> story</p>'],
  ['the end of a paragraph', '<p>one</p><p>two</p>', 4, '<p>one</p>[img]<p>two</p>'],
  ['the end of the document', '<p>one</p><p>two</p>', 9, '<p>one</p><p>two</p>[img]'],
  // The empty paragraph stays under the image: there is no other place to type after it.
  ['an empty paragraph', '<p>one</p><p></p>', 6, '<p>one</p>[img]<p></p>'],
  ['an empty post', '', 1, '[img]<p></p>'],
  ['the end of a list item', '<ul><li><p>one</p></li><li><p>two</p></li></ul>', 6, '<ul><li><p>one</p>[img]</li><li><p>two</p></li></ul>'],
] as const) {
  test(`an image pasted at ${where}`, async () => {
    const editor = editorWith(content)
    editor.commands.setTextSelection(pos)
    paste(editor)
    expect(await bodyAfter(editor)).toBe(expected)
  })
  test(`an image dropped at ${where}`, async () => {
    const editor = editorWith(content)
    drop(editor, pos)
    expect(await bodyAfter(editor)).toBe(expected)
  })
}

test('an image dropped outside the text goes at the top', async () => {
  const editor = editorWith('<p>one</p>')
  drop(editor, null)
  expect(await bodyAfter(editor)).toBe('[img]<p>one</p>')
})

test('an image dropped after a last image goes under it', async () => {
  const editor = editorWith(`<p>one</p>${OLD}`)
  drop(editor, editor.state.doc.content.size)
  expect(await bodyAfter(editor)).toBe(`<p>one</p>${OLD}[img]`)
})

for (const [where, content, pos, expected] of [
  ['last', `<p>one</p>${OLD}`, 5, '<p>one</p>[img]'],
  ['first', `${OLD}<p>one</p>`, 0, '[img]<p>one</p>'],
  ['only', OLD, 0, '[img]'],
] as const) {
  test(`an image pasted over the selected ${where} image replaces it, and one undo brings it back`, async () => {
    const editor = editorWith(content)
    editor.commands.setNodeSelection(pos)
    paste(editor)
    expect(await bodyAfter(editor)).toBe(expected)
    editor.commands.undo()
    expect(editor.getHTML()).toBe(content)
  })
}

test('an image pasted over selected text replaces the text', async () => {
  const editor = editorWith('<p>one two three</p>')
  editor.commands.setTextSelection({ from: 5, to: 8 })
  paste(editor)
  expect(await bodyAfter(editor)).toBe('<p>one </p>[img]<p> three</p>')
})

test('an image pasted over the whole post leaves a paragraph to type in', async () => {
  const editor = editorWith('<p>one</p><p>two</p>')
  editor.commands.selectAll()
  paste(editor)
  expect(await bodyAfter(editor)).toBe('[img]<p></p>')
})

test('an image pasted in a caption goes under the figure', async () => {
  const figure = '<figure><img src="https://example.com/old.png" draggable="false" contenteditable="false"><figcaption>Caption</figcaption></figure>'
  const editor = editorWith(`${figure}<p>one</p>`)
  editor.commands.setTextSelection(4)
  paste(editor)
  expect(await bodyAfter(editor)).toBe(`${figure}[img]<p>one</p>`)
})

test('a dropped image leaves what was selected elsewhere', async () => {
  const editor = editorWith('<p>one</p><p>two</p>')
  editor.commands.setTextSelection({ from: 1, to: 4 })
  drop(editor, 9)
  expect(await bodyAfter(editor)).toBe('<p>one</p><p>two</p>[img]')
})

test('text typed over the selection while the image is read is kept', async () => {
  const editor = editorWith('<p>one two</p>')
  editor.commands.setTextSelection({ from: 5, to: 8 })
  paste(editor)
  editor.view.dispatch(editor.state.tr.insertText('typed'))
  expect(await bodyAfter(editor)).toBe('<p>one typed</p>[img]')
})

test('an image that cannot be read leaves what was selected', async () => {
  const editor = editorWith(`<p>one</p>${OLD}`)
  editor.commands.setNodeSelection(5)
  paste(editor, 'image/x-bad')
  expect(await bodyAfter(editor)).toBe(`<p>one</p>${OLD}`)
  expect(editor.state.selection).toBeInstanceOf(NodeSelection)
  expect(toasts).toEqual(['Couldn’t read that image. Nothing was added.'])
})

test('an insert that fails says so, removes the placeholder and keeps what was selected', async () => {
  const editor = editorWith(`<p>one</p>${OLD}`)
  editor.registerPlugin(new Plugin({ filterTransaction: (tr: any) => { if (tr.docChanged) throw new RangeError('no'); return true } }))
  editor.commands.setNodeSelection(5)
  paste(editor)
  expect(editor.view.dom.querySelector('.img-placeholder')).not.toBeNull()
  expect(await bodyAfter(editor)).toBe(`<p>one</p>${OLD}`)
  expect(editor.view.dom.querySelector('.img-placeholder')).toBeNull()
  expect(toasts).toEqual(['Couldn’t add that image. Nothing changed.'])
})

test('leaving the post while the image is read does nothing', async () => {
  const editor = editorWith('<p>one</p>')
  const errors: unknown[] = []
  const onError = (e: unknown) => errors.push(e)
  process.on('unhandledRejection', onError)
  paste(editor)
  editors.splice(0)
  editor.destroy()
  await settle()
  process.off('unhandledRejection', onError)
  expect(errors).toEqual([])
  expect(toasts).toEqual([])
})
