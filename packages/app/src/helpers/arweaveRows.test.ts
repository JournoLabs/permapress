import { expect, test } from 'bun:test'
import { arweaveRows, filesInBag } from './arweaveRows'

const IMG = 'https://example.com/img/river.jpg'

test('the text comes first, with its size', () => {
  expect(arweaveRows('x'.repeat(2048), [])).toMatchObject([
    { kind: 'html', detail: 'Stored field after sanitize · 2 KB', short: '2 KB' },
  ])
})
test('a file is named by its file name', () => {
  const [row] = arweaveRows('', [{ property: 'audio', url: 'https://example.com/a/episode-4.mp3?x=1' }])
  expect(row).toMatchObject({ kind: 'audio', short: 'episode-4.mp3' })
  expect(row!.detail).toContain('episode-4.mp3')
})
test('an address is listed once, in the body and as the feature image', () => {
  const rows = arweaveRows(`<p>a</p><img src="${IMG}"><img src="https://example.com/b.jpg">`, [
    { property: 'featureImage', url: IMG },
  ])
  expect(rows.map((r) => [r.kind, r.short])).toEqual([
    ['html', '90 B'],
    ['featureImage', 'river.jpg'],
    ['inline image', 'b.jpg'],
  ])
})
test('no html, no html row', () => expect(arweaveRows('', [])).toEqual([]))

test('the files in a bag, by address', () => {
  expect(
    filesInBag({ title: 'T', video: 'https://example.com/v.mp4', featureImage: { url: IMG }, audio: '' }),
  ).toEqual([
    { property: 'featureImage', url: IMG },
    { property: 'video', url: 'https://example.com/v.mp4' },
  ])
})
test('bytes are never shown as a name', () => {
  expect(filesInBag({ featureImage: 'data:image/png;base64,AAAA' })).toEqual([])
})
