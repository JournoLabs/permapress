import { describe, expect, test } from 'bun:test'
import { postArticleFields, postHeadFields } from './postFields'

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')
const post = (html: string) => ({ data: { title: 'A title', html }, timeCreated: 0 })

describe('postHeadFields reading time', () => {
  test('counts the e-content, not the head, title block or an inlined image', () => {
    const archive =
      `<!doctype html><html><head><title>${words(900)}</title></head><body>` +
      `<article class="h-entry"><header><h1 class="p-name">${words(900)}</h1></header>` +
      `<div class="e-content"><p>${words(440)}</p>` +
      `<img src="data:image/png;base64,${'A'.repeat(2_000_000)}"></div></article></body></html>`
    expect(postHeadFields(post(archive)).read).toBe('2 min read')
  })

  test('a fragment from before archives counts all its text, without its head', () => {
    expect(postHeadFields(post(`<p>${words(660)}</p>`)).read).toBe('3 min read')
    expect(postHeadFields(post(`<head><title>${words(900)}</title></head><p>hi</p>`)).read).toBe(
      '1 min read',
    )
  })

  test('with no body, the summary or title is what is read', () => {
    expect(postHeadFields({ data: { title: 'Only a title' }, timeCreated: 0 }).read).toBe('1 min read')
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
