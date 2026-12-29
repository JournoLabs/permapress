// What the Node build adds to a redirect, so its page cache can keep it.
import { expect, mock, test } from 'bun:test'
import { redirectCacheHeaders } from '../lib/cacheHeaders'

mock.module('astro:middleware', () => ({ defineMiddleware: (handler: unknown) => handler }))
// By a variable: the root type check can't resolve `astro:middleware`.
const path = './redirectCache'
const { onRequest } = (await import(path)) as {
  onRequest: (context: unknown, next: () => Promise<Response>) => Promise<Response>
}

const cacheOf = async (response: Response) =>
  (await onRequest({}, async () => response)).headers.get('Cache-Control')
const moved = (headers = {}) => new Response(null, { status: 301, headers: { Location: '/new', ...headers } })

test('a redirect with no Cache-Control gets the short one', async () => {
  expect(await cacheOf(moved())).toBe(redirectCacheHeaders()['Cache-Control'])
})

test('a redirect with one keeps it, and a page gets none', async () => {
  expect(await cacheOf(moved({ 'Cache-Control': 'public, max-age=3600' }))).toBe('public, max-age=3600')
  expect(await cacheOf(new Response('page'))).toBe(null)
})
