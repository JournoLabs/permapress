// G10-09: ImageResizer's onResizeEnd calls setImage({src,width,height}); Image has no width/height
// attributes and setImage inserts a new node, so alt and title are lost.
// Runs the real ImageResizer's onResizeEnd handler (react-moveable is stubbed out; we read its props).
import { expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const w = dom.window as any
Object.assign(globalThis, {
  window: w, document: w.document, navigator: w.navigator, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement,
  DOMParser: w.DOMParser, getComputedStyle: w.getComputedStyle, MutationObserver: w.MutationObserver,
  requestAnimationFrame: (cb: any) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
})
mock.module('react-moveable', () => ({ default: function Moveable() { return null } }))

const { Editor } = await import('@tiptap/core')
const { defaultExtensions } = await import('./index')
const { ImageResizer } = await import('./image-resizer')

test('resize keeps alt/title and records the new size', () => {
  const el = document.createElement('div'); document.body.appendChild(el)
  const editor = new Editor({
    element: el, extensions: defaultExtensions as any[], editable: true,
    content: '<p>x</p><img src="https://example.com/a.png" alt="A cat" title="Cat"><p>y</p>',
  })
  // Select the image node, then emulate Moveable having resized it.
  let pos = -1
  editor.state.doc.descendants((n, p) => { if (n.type.name === 'image') pos = p })
  editor.commands.setNodeSelection(pos)
  const img = el.querySelector('img') as HTMLImageElement
  img.classList.add('ProseMirror-selectednode')
  img.style.width = '200px'; img.style.height = '100px'

  console.log('G10-09 before:', editor.getHTML())
  const tree: any = (ImageResizer as any)({ editor })
  const moveable = [].concat(tree.props.children)[0] as any
  moveable.props.onResizeEnd()
  const after = editor.getHTML()
  console.log('G10-09 after :', after)
  editor.destroy()

  expect(after).toContain('alt="A cat"')
  expect(after).toContain('title="Cat"')
  expect(after).toMatch(/width="?200/)
  expect(after).toMatch(/height="?100/)
})
