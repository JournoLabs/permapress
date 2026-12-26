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

/** The body as the editor saves it after loading `html`. */
const saved = (html: string) => {
  const editor = new Editor({ element: document.createElement('div'), extensions: defaultExtensions as any[], content: html, editable: true })
  editors.push(editor)
  return editor.getHTML()
}
const img = (n: number, attrs = '') => `<img src="https://example.com/${n}.png"${attrs}>`
const srcs = (html: string) => [...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map((m) => m[1])

test.each([
  ['an image with a caption', `<figure>${img(1, ' alt="a"')}<figcaption>A cat.</figcaption></figure>`, 'A cat.'],
  ['a linked picture', `<figure><a href="https://example.com/"><picture><source srcset="https://example.com/1.webp">${img(1)}</picture></a><figcaption>A cat.</figcaption></figure>`, 'A cat.'],
  ['an image with no figcaption, captioned from its alt', `<figure>${img(1, ' alt="a"')}</figure>`, 'a'],
  ['a lazy image with its noscript copy', `<figure>${img(1)}<noscript>${img(2)}</noscript><figcaption>A cat.</figcaption></figure>`, 'A cat.'],
])('a figure of one image stays a figure: %s', (_, html, caption) => {
  const out = saved(html)
  expect(srcs(out)).toEqual(['https://example.com/1.png'])
  expect(out).toStartWith('<figure>')
  expect(out).toEndWith(`<figcaption>${caption}</figcaption></figure>`)
  expect(saved(out)).toBe(out)
})

test('a figure around code keeps the code block, with the caption after it', () => {
  const out = saved('<figure><pre><code class="language-js">let a = 1\nlet b = 2</code></pre><figcaption>Listing 1</figcaption></figure>')
  expect(out).toBe('<pre><code class="language-js">let a = 1\nlet b = 2</code></pre><p>Listing 1</p>')
})

test('a figure around a quote keeps the quote, with the caption after it', () => {
  const out = saved('<figure><blockquote><p>So it goes.</p></blockquote><figcaption>A speaker</figcaption></figure>')
  expect(out).toBe('<blockquote><p>So it goes.</p></blockquote><p>A speaker</p>')
})

// The schema has no table, so a table is its text wherever it stands; the figure must not lose that.
test('a figure around a table keeps the text a table outside a figure keeps', () => {
  const table = '<table><tbody><tr><td>Oslo</td><td>3 mm</td></tr></tbody></table>'
  expect(saved(`<figure>${table}<figcaption>Rainfall</figcaption></figure>`)).toBe(`${saved(table)}<p>Rainfall</p>`)
  expect(saved(table)).toContain('Oslo')
})

test('a table beside an image keeps both', () => {
  const out = saved(`<figure>${img(1)}<table><tbody><tr><td>Oslo</td></tr></tbody></table></figure>`)
  expect(srcs(out)).toEqual(['https://example.com/1.png'])
  expect(out).toContain('Oslo')
})

test('a figure with no image leaves its caption and no empty image', () => {
  expect(saved('<figure><iframe src="https://example.com/v"></iframe><figcaption>A film</figcaption></figure>')).toBe('<p>A film</p>')
})

test.each([
  ['nested figures', `<figure><figure>${img(1)}<figcaption>One</figcaption></figure><figure>${img(2)}<figcaption>Two</figcaption></figure><figcaption>Both</figcaption></figure>`],
  ['one nested figure', `<figure><figure>${img(1)}<figcaption>One</figcaption></figure><figcaption>Both</figcaption></figure>`],
  ['a list of figures', `<figure><ul><li><figure>${img(1)}<figcaption>One</figcaption></figure></li><li><figure>${img(2)}<figcaption>Two</figcaption></figure></li></ul><figcaption>Both</figcaption></figure>`],
  ['bare and linked images', `<figure><a href="https://example.com/">${img(1)}</a>${img(2)}<figcaption>Both</figcaption></figure>`],
])('a gallery keeps every image and caption: %s', (_, html) => {
  const out = saved(html)
  expect(srcs(out)).toEqual(srcs(html))
  for (const [, caption] of html.matchAll(/<figcaption>([^<]+)/g)) expect(out).toContain(caption!)
  expect(out).toEndWith('<p>Both</p>')
  expect(saved(out)).toBe(out)
})
