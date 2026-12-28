// What Save and Turn on write to a saved feed.
import { afterEach, beforeEach, expect, test } from 'bun:test'
import { keepStandInFor } from '~/helpers/createIdentity'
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

// keepStandInFor, which publishRecord calls before a stand-in goes out (0246).
const draft = (value: unknown) => {
  const saved: unknown[] = []
  const keptFor = {
    value,
    setValue(next: unknown) {
      this.value = next
    },
    async save() {
      saved.push(this.value)
    },
  }
  return { item: { seedUid: undefined as string | undefined, allProperties: { keptFor } }, saved }
}

test('a draft stand-in is pointed at the publication’s uid, once', async () => {
  const { item, saved } = draft('pub-local')
  await keepStandInFor(item, '0xpub')
  await keepStandInFor(item, '0xpub')
  expect(saved).toEqual(['0xpub'])
})

test('a published stand-in keeps the publication it has', async () => {
  const { item, saved } = draft('0xother')
  item.seedUid = '0xjane'
  await keepStandInFor(item, '0xpub')
  expect(saved).toEqual([])
})

test('a stand-in with no publication to keep it isn’t published', async () => {
  await expect(keepStandInFor(draft('pub-local').item, undefined)).rejects.toThrow('which publication keeps')
  await expect(keepStandInFor({ allProperties: {} }, '0xpub')).rejects.toThrow('which publication keeps')
})
