// The route check every request passes (0357): a route the site doesn't have never reaches its page.
import { beforeEach, expect, mock, test } from 'bun:test'
import { PERMAPRESS_SITE, readSiteSettings, type SiteSettings } from '../site-settings.mjs'
import { negativeCacheHeaders } from './lib/cacheHeaders'

const settings = (more: Record<string, string>) => readSiteSettings({ SITE_ADDRESS: 'words.example.org', ...more })
const network = settings({ SITE_SCOPE: 'network' })
const titles = settings({ SITE_SCOPE: 'titles', SITE_TITLES: `0x${'a'.repeat(64)}` })

let site: SiteSettings = network
mock.module('astro:middleware', () => ({ defineMiddleware: (handler: unknown) => handler }))
mock.module('./lib/query', () => ({
  siteQueryBySchema: null,
  siteGetSeeds: null,
  siteGetClaims: null,
  siteClaimsByIdentity: null,
}))
mock.module('./lib/siteConfig', () => ({ siteConfig: () => site, siteBrandFor: () => null }))

type Handler = (context: unknown, next: () => Promise<Response>) => Promise<Response>
// By a variable: the root type check can't resolve `astro:middleware`.
const path = './middleware'
const { onRequest } = (await import(path)) as { onRequest: Handler }

let rendered = 0
beforeEach(() => {
  rendered = 0
})

const answer = async (on: SiteSettings, routePattern: string, isPrerendered = false, headers = {}) => {
  site = on
  const url = new URL('https://words.example.org/posts')
  const request = new Request(url, { headers })
  const response = await onRequest({ routePattern, isPrerendered, url, request, locals: {} }, async () => {
    rendered++
    return new Response('page')
  })
  return { status: response.status, body: await response.text(), cache: response.headers.get('Cache-Control') }
}
const NOT_FOUND = { status: 404, body: '', cache: negativeCacheHeaders()['Cache-Control'] }

test('a directory is a 404 on a titles site and a page on a network site', async () => {
  expect(await answer(titles, '/posts')).toEqual(NOT_FOUND)
  expect(rendered).toBe(0)
  expect(await answer(network, '/posts')).toMatchObject({ status: 200, body: 'page' })
  expect(rendered).toBe(1)
})

test('a route with no kind is a 404 on every site, prerendered or not', async () => {
  for (const on of [titles, network, PERMAPRESS_SITE]) {
    expect(await answer(on, '/drafts')).toEqual(NOT_FOUND)
    expect(await answer(on, '/drafts', true)).toEqual(NOT_FOUND)
  }
  expect(rendered).toBe(0)
})

test('a request that overrides its path is refused uncached, not answered with a 404 to keep', async () => {
  expect(await answer(titles, '/posts', false, { 'x-astro-path': '/posts' })).toEqual({ status: 400, body: '', cache: 'no-store' })
  expect(rendered).toBe(0)
})
