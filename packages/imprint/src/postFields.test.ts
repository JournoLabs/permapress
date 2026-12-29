import { describe, expect, test } from 'bun:test'
import { postArticleFields, postHeadFields } from './postFields'

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')
const post = (html: string) => ({ data: { title: 'A title', html }, timeCreated: 0 })

describe('a card reads its time from the sealed word count, never from html (0243)', () => {
  const read = (data: Record<string, unknown>) =>
    postHeadFields({ data: { title: 'A title', ...data }, timeCreated: 0 }).read

  test('220 words a minute, and never less than one', () => {
    expect(read({ wordCount: '440' })).toBe('2 min read')
    expect(read({ wordCount: 660 })).toBe('3 min read')
    expect(read({ wordCount: '0' })).toBe('1 min read')
  })

  test('no count, or one that is not a non-negative integer, is no reading time', () => {
    for (const wordCount of [undefined, null, '', '-1', -1, '2.5', 2.5, '1e3', 'many', '9'.repeat(30), {}]) {
      expect(read({ wordCount })).toBeNull()
    }
  })

  test("html holds the body's address when the body was not loaded, and is not counted", () => {
    expect(read({ html: `https://arweave.net/raw/${'a'.repeat(43)}` })).toBeNull()
    expect(read({ html: `<p>${words(660)}</p>`, summary: 'A summary' })).toBeNull()
  })
})

describe('postArticleFields reading time', () => {
  test('counts the e-content, not the head, title block or an inlined image', () => {
    const archive =
      `<!doctype html><html><head><title>${words(900)}</title></head><body>` +
      `<article class="h-entry"><header><h1 class="p-name">${words(900)}</h1></header>` +
      `<div class="e-content"><p>${words(440)}</p>` +
      `<img src="data:image/png;base64,${'A'.repeat(2_000_000)}"></div></article></body></html>`
    expect(postArticleFields(post(archive)).read).toBe('2 min read')
  })

  test('a fragment from before archives counts all its text, without its head', () => {
    expect(postArticleFields(post(`<p>${words(660)}</p>`)).read).toBe('3 min read')
    expect(postArticleFields(post(`<head><title>${words(900)}</title></head><p>hi</p>`)).read).toBe('1 min read')
  })

  test('with no body, the summary or title is what is read', () => {
    expect(postArticleFields({ data: { title: 'Only a title' }, timeCreated: 0 }).read).toBe('1 min read')
  })

  test('counts the body it renders, whatever count was sealed', () => {
    const data = { title: 'A title', html: `<p>${words(660)}</p>`, wordCount: '9000' }
    expect(postArticleFields({ data, timeCreated: 0 }).read).toBe('3 min read')
  })
})

describe('postArticleFields feature strip', () => {
  const body = '<img src="data:image/png;base64,AAAA"><p>First line.</p>'

  test('a leading image stays when nothing draws a feature', () => {
    expect(postArticleFields(post(body)).body).toContain('<img')
  })

  test('drawsFeature strips it, as the published feature will', () => {
    expect(postArticleFields(post(body), { drawsFeature: true }).body).not.toContain('<img')
  })
})
