// G10-08: the read-only list lacked HorizontalRule, Underline, Highlight, TextStyle/Color, TaskList/TaskItem.
// Load the same HTML into a TipTap Editor with each list and compare getHTML().
import { expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const w = dom.window as any
Object.assign(globalThis, {
  window: w, document: w.document, navigator: w.navigator, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement,
  DOMParser: w.DOMParser, getComputedStyle: w.getComputedStyle, MutationObserver: w.MutationObserver,
  requestAnimationFrame: (cb: any) => setTimeout(cb, 0), cancelAnimationFrame: clearTimeout,
})

const { Editor } = await import('@tiptap/core')
const { contentExtensions, defaultExtensions } = await import('./index')

const html = '<p>a</p><hr><p><u>under</u> <mark>marked</mark> <span style="color: #ff0000">red</span></p>'
  + '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>task</p></li></ul>'

const render = (extensions: any[], editable: boolean) => {
  const e = new Editor({ element: document.createElement('div'), extensions, content: html, editable })
  const out = e.getHTML(); e.destroy(); return out
}

test('read-only list renders what the edit list renders', () => {
  const edit = render(defaultExtensions as any[], true)
  const read = render(contentExtensions as any[], false)
  console.log('G10-08 edit view :', edit)
  console.log('G10-08 read-only :', read)
  for (const needle of ['<hr', '<u>', '<mark', 'data-type="taskList"', 'color']) {
    console.log(`G10-08 ${needle}: edit=${edit.includes(needle)} read-only=${read.includes(needle)}`)
  }
  expect(read).toBe(edit)
})
