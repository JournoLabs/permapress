import { expect, test } from 'bun:test'
import { refusePathOverride } from './pathOverride'

test('a request that names another path in x-astro-path is refused, and the answer is never cached', () => {
  for (const path of ['/posts/other', '']) {
    const refused = refusePathOverride(new Headers({ 'x-astro-path': path }))
    expect(refused?.status).toBe(400)
    expect(refused?.headers.get('Cache-Control')).toBe('no-store')
  }
})

test('any other request goes through', () => {
  expect(refusePathOverride(new Headers({ accept: 'text/html' }))).toBeNull()
})
