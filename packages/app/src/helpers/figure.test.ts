// G06-09: Figure's markdown input rule read src from the alt group and alt from the src group,
// and, unanchored, could match text earlier in the block.
import { afterEach, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const w = dom.window as any
Object.assign(globalThis, {
  window: w, document: w.document, navigator: w.navigator, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement,
  DOMParser: w.DOMParser, getComputedStyle: w.getComputedStyle, MutationObserver: w.MutationObserver,
  requestAnimationFrame: (cb: any) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
})

const { Editor } = await import('@tiptap/core')
const { defaultExtensions } = await import('~/components/Editor/ui/editor/extensions')

const editors: any[] = []
afterEach(() => { editors.splice(0).forEach((e) => e.destroy()) })

/** Load `before`, put the cursor at the end, and type `typed` one character at a time. */
const typeAfter = (before: string, typed: string) => {
  const editor = new Editor({ element: document.createElement('div'), extensions: defaultExtensions as any[], content: before, editable: true })
  editors.push(editor)
  editor.commands.focus('end')
  for (const char of typed) {
    const { view } = editor
    const { from, to } = view.state.selection
    const handled = view.someProp('handleTextInput', (f: any) => f(view, from, to, char))
    if (!handled) view.dispatch(view.state.tr.insertText(char, from, to))
  }
  return editor
}

const figures = (editor: any) => {
  const found: Record<string, unknown>[] = []
  editor.state.doc.descendants((node: any) => { if (node.type.name === 'figure') found.push(node.attrs) })
  return found
}

test('a markdown image typed after text makes a figure with src and alt the right way round', () => {
  const editor = typeAfter('<p>x</p>', '![cat](https://example.com/cat.png)')
  expect(figures(editor)).toEqual([{ src: 'https://example.com/cat.png', alt: 'cat', title: null }])
  expect(editor.getText()).toContain('x')
})

test('the title is read from the quoted part', () => {
  const editor = typeAfter('<p>x</p>', '![cat](https://example.com/cat.png "Kitty")')
  expect(figures(editor)).toEqual([{ src: 'https://example.com/cat.png', alt: 'cat', title: "Kitty" }])
})

test('an image pattern earlier in the block does not fire on later typing', () => {
  const editor = new Editor({ element: document.createElement('div'), extensions: defaultExtensions as any[], content: '<p>x</p>', editable: true })
  editors.push(editor)
  // Pasted, not typed: no rule runs for it.
  editor.commands.insertContentAt(editor.state.doc.content.size - 1, '![cat](https://example.com/cat.png) and')
  editor.commands.focus('end')
  const { view } = editor
  const { from, to } = view.state.selection
  view.someProp('handleTextInput', (f: any) => f(view, from, to, 'x'))
  expect(figures(editor)).toEqual([])
})
