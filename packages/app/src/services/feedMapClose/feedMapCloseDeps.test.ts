// What Save and Turn on write to a saved feed.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { feedMapCloseDeps } from './feedMapCloseDeps'
import type { FeedMapCloseInput } from './feedMapCloseRun'

const realFetch = globalThis.fetch
beforeEach(() => {
  process.env.VITE_BILLING_ENABLED = '1'
})
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.VITE_BILLING_ENABLED
})

const input = {
  feedUrl: 'https://example.com/rss',
  publicationName: 'The Other Paper',
  pipelineId: 9,
  draftId: 'draft',
  support: false,
} as FeedMapCloseInput
const write = {
  publicationSeedUid: '0xother',
  mappingDocument: { version: 1, sourceKind: 'rss', mappings: [] } as never,
  enabled: false,
}

test('saving a saved feed sends the publication it now publishes to', async () => {
  const sent: { url: string; method?: string; body: Record<string, unknown> }[] = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), method: init.method, body: JSON.parse(String(init.body)) })
    return Response.json({ id: 9 })
  }) as typeof fetch
  await feedMapCloseDeps.savePipeline('token', input, write)
  expect(sent).toHaveLength(1)
  expect(sent[0]!.url).toEndWith('/api/auto-publish/pipelines/9')
  expect(sent[0]!.method).toBe('PUT')
  expect(sent[0]!.body).toMatchObject({ publicationSeedUid: '0xother', publicationName: 'The Other Paper', enabled: false })
})

test('a publication with no name clears the stored one, and an unknown name leaves it', async () => {
  const bodies: Record<string, unknown>[] = []
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)))
    return Response.json({ id: 9 })
  }) as typeof fetch
  await feedMapCloseDeps.savePipeline('token', { ...input, publicationName: null }, write)
  await feedMapCloseDeps.savePipeline('token', { ...input, publicationName: undefined }, write)
  expect(bodies[0]).toMatchObject({ publicationSeedUid: '0xother', publicationName: null })
  expect(bodies[1]).not.toHaveProperty('publicationName')
})

test('a refusal keeps the server’s sentence', async () => {
  globalThis.fetch = (async () => Response.json({ error: 'Premium required' }, { status: 403 })) as unknown as typeof fetch
  await expect(feedMapCloseDeps.savePipeline('token', input, write)).rejects.toThrow('Premium required')
})
