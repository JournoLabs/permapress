import { describe, expect, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
const w = dom.window as any
Object.assign(globalThis, { window: w, document: w.document, DOMParser: w.DOMParser, Node: w.Node })

const { getProcessedHtml } = await import('./html')

const para = 'This is a sentence of body text that Readability will keep as content. '.repeat(8)
const pageWith = (inner: string) => `<!doctype html><html><head><title>Post</title></head><body><article>
<h1>Post</h1><p>${para}</p>${inner}<p>${para}</p><p>${para}</p></article></body></html>`

const processed = (inner: string) => getProcessedHtml(pageWith(inner), 'https://example.com/post')!.processedHtml

/** What `run` creates in, or parses into, the app's own document. */
const liveDocumentWrites = (run: () => void) => {
  const writes: string[] = []
  const { createElement } = document
  const innerHTML = Object.getOwnPropertyDescriptor(w.Element.prototype, 'innerHTML')!
  document.createElement = ((tag: string) => {
    writes.push(`createElement ${tag}`)
    return createElement.call(document, tag)
  }) as typeof document.createElement
  Object.defineProperty(w.Element.prototype, 'innerHTML', {
    ...innerHTML,
    set (this: Element, value: string) {
      if (this.ownerDocument === document) writes.push(`innerHTML ${value}`)
      innerHTML.set!.call(this, value)
    },
  })
  try {
    run()
  } finally {
    delete (document as any).createElement
    Object.defineProperty(w.Element.prototype, 'innerHTML', innerHTML)
  }
  return writes
}

describe('an <aside>', () => {
  test('becomes a blockquote with the same children', () => {
    const html = processed('<aside><p>A <strong>pulled</strong> line.</p><p>Another.</p></aside>')
    expect(html).toContain('<blockquote><p>A <strong>pulled</strong> line.</p><p>Another.</p></blockquote>')
    expect(html).not.toContain('<aside')
  })

  test('inside another becomes a blockquote too', () => {
    const html = processed('<aside><p>Outer line.</p><aside><p>Inner line.</p></aside></aside>')
    expect(html).toContain('<blockquote><p>Outer line.</p><blockquote><p>Inner line.</p></blockquote></blockquote>')
  })

  // jsdom loads no images, so this asserts which document owns the page's nodes.
  test('stays in the parsed document, never the app\'s own', () => {
    let html = ''
    const writes = liveDocumentWrites(() => {
      html = processed('<aside><p>An aside with a picture.</p><img src="https://example.com/a.png"></aside>')
    })
    expect(html).toContain('An aside with a picture.')
    expect(writes).toEqual([])
  })
})
