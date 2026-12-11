// G04-09, G21-01: every permapress-api call parses `{ error }` the same way, so Settings and the
// sign-in toast show the server's words instead of a raw JSON body, and a 401 is read by status.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { ApiError, apiFetch, apiResponse, resolveMediaAbsoluteUrl } from './permapressApi'
import { createFeedPipeline, type FeedPipelineWriteBody } from './autoPublishApi'
import { fetchBillingStatus, fetchSupportAccess } from './billingApi'

type Call = { url: string; init: RequestInit }
let calls: Call[] = []
let reply: () => Response
const realFetch = globalThis.fetch

beforeEach(() => {
  process.env.VITE_BILLING_ENABLED = '1'
  process.env.VITE_BILLING_API_BASE_URL = 'https://api.example.com/'
  calls = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return reply()
  }) as typeof fetch
})
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.VITE_BILLING_ENABLED
  delete process.env.VITE_BILLING_API_BASE_URL
  delete process.env.VITE_BETA_API_BASE_URL
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

test('the server’s error text and status, not the raw body', async () => {
  reply = () => json(401, { error: 'Invalid token' })
  const err = await fetchBillingStatus('jwt').catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).message).toBe('Invalid token')
  expect((err as ApiError).status).toBe(401)
})

test('an HTML or empty error body falls back to the call’s name and status', async () => {
  reply = () => new Response('<html>Bad gateway</html>', { status: 502 })
  await expect(fetchBillingStatus('jwt')).rejects.toThrow('Status failed (502)')
  reply = () => new Response('', { status: 500 })
  await expect(apiFetch('/api/x', { fallback: 'That did not work.' })).rejects.toThrow(
    'That did not work.',
  )
})

test('sends the Bearer token and a JSON body to the billing origin', async () => {
  reply = () => json(200, { ok: true })
  await apiFetch('/api/auto-publish/preview', { token: 'jwt', body: { feedUrl: 'f' } })
  const [{ url, init }] = calls
  expect(url).toBe('https://api.example.com/api/auto-publish/preview')
  expect(init.method).toBe('POST')
  expect(init.headers).toEqual({ Authorization: 'Bearer jwt', 'Content-Type': 'application/json' })
  expect(init.body).toBe('{"feedUrl":"f"}')
})

test('passed statuses come back to the caller', async () => {
  reply = () => json(404, { error: 'Not found' })
  expect(await fetchSupportAccess('jwt')).toBeNull()
  reply = () => json(429, { nextCheckAt: 'later' })
  expect((await apiResponse('/api/x', { method: 'POST', pass: [429] })).status).toBe(429)
})

test('the invite gate has its own origin and works with billing off', async () => {
  process.env.VITE_BILLING_ENABLED = '0'
  reply = () => json(200, { unlocked: true })
  await apiFetch('/api/beta/status', { api: 'beta' })
  expect(calls[0]!.url).toBe('/api/beta/status')
  expect(() => resolveMediaAbsoluteUrl('/media/1')).toThrow('Billing API is not configured')
})

const pipelineBody: FeedPipelineWriteBody = {
  feedUrl: 'https://example.com/rss.xml',
  mappingDocument: { version: 1, sourceKind: 'rss', mappings: [] } as never,
  enabled: true,
}
const sent = (call: Call) => JSON.parse(call.init.body as string) as Record<string, unknown>
/** The POST answers `status` with this pipeline; a PUT echoes what it was sent. */
const replyToCreate = (status: number, pipeline: { id: number; enabled: boolean }) => {
  reply = () =>
    calls.at(-1)!.init.method === 'PUT'
      ? json(200, { id: pipeline.id, ...sent(calls.at(-1)!) })
      : json(status, pipeline)
}

test('a new pipeline names its create and makes one request', async () => {
  replyToCreate(201, { id: 7, enabled: true })
  const saved = await createFeedPipeline('jwt', 'pub-uid', 'draft-1', pipelineBody)
  expect(saved.id).toBe(7)
  expect(calls).toHaveLength(1)
  expect(sent(calls[0]!)).toMatchObject({ createKey: 'draft-1', publicationSeedUid: 'pub-uid' })
})

test('a repeated create writes this try’s body to the pipeline the first try made', async () => {
  replyToCreate(200, { id: 7, enabled: false })
  const saved = await createFeedPipeline('jwt', 'pub-uid', 'draft-1', pipelineBody)
  expect(calls).toHaveLength(2)
  expect(calls[1]!.url).toEndWith('/api/auto-publish/pipelines/7')
  expect(calls[1]!.init.method).toBe('PUT')
  expect(sent(calls[1]!)).toMatchObject({ publicationSeedUid: 'pub-uid', enabled: true })
  expect(sent(calls[1]!).createKey).toBeUndefined()
  expect(saved.enabled).toBe(true)
})

test('support’s repeat leaves the pipeline off or on as it found it (0219)', async () => {
  replyToCreate(200, { id: 7, enabled: false })
  await createFeedPipeline('support', 'pub-uid', 'draft-1', pipelineBody, { keepEnabled: true })
  expect(sent(calls[1]!).enabled).toBe(false)
})
