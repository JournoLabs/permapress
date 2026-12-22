// Re-publish's API client: every refusal is a RepublishRefusal carrying the server's code and
// whatever it names beside it (list_changed's added and removed, a 409's migrationId).
import { afterEach, beforeEach, expect, test } from 'bun:test'
import {
  approve,
  createMigration,
  getSample,
  listAllCandidates,
  RepublishRefusal,
  testCandidate,
} from './republishApi'

type Call = { url: string; init: RequestInit }
let calls: Call[] = []
let replies: Array<() => Response> = []
const realFetch = globalThis.fetch

beforeEach(() => {
  process.env.VITE_BILLING_ENABLED = '1'
  process.env.VITE_BILLING_API_BASE_URL = 'https://api.example.com/'
  calls = []
  replies = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const next = replies.shift()
    if (!next) throw new Error(`no reply for ${url}`)
    return next()
  }) as typeof fetch
})
afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.VITE_BILLING_ENABLED
  delete process.env.VITE_BILLING_API_BASE_URL
})

const json = (status: number, body: unknown) => () =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const BODY = { expectedCount: 2, listHash: 'ab', message: 'PermaPress: publish 2 posts', signature: '0x1' }
const APPROVED = { approval: { id: 7, count: 2, listHash: 'ab', createdAt: null }, migration: { id: 3 } }

test('approve answers created for 201 and not for 200', async () => {
  replies.push(json(201, APPROVED), json(200, APPROVED))
  const first = await approve('jwt', 3, BODY)
  const again = await approve('jwt', 3, BODY)
  expect(first.created).toBe(true)
  expect(first.approval.id).toBe(7)
  expect(again.created).toBe(false)
  expect(calls[0].url).toBe('https://api.example.com/api/migrations/3/approve')
  expect(calls[0].init.method).toBe('POST')
  expect(JSON.parse(String(calls[0].init.body))).toEqual(BODY)
  expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer jwt')
})

test('a 409 list_changed throws RepublishRefusal with added and removed in extra', async () => {
  replies.push(
    json(409, {
      error: 'The posts changed since you signed.',
      code: 'list_changed',
      count: 3,
      listHash: 'cd',
      added: [11],
      removed: [],
    }),
  )
  const err = await approve('jwt', 3, BODY).catch((e: unknown) => e)
  expect(err).toBeInstanceOf(RepublishRefusal)
  const r = err as RepublishRefusal
  expect(r.status).toBe(409)
  expect(r.code).toBe('list_changed')
  expect(r.message).toBe('The posts changed since you signed.')
  expect(r.extra).toEqual({ count: 3, listHash: 'cd', added: [11], removed: [] })
})

test('a 503 link_unchecked throws with status 503', async () => {
  replies.push(json(503, { error: "PermaPress couldn't check ghost.test just now.", code: 'link_unchecked' }))
  const err = (await approve('jwt', 3, BODY).catch((e: unknown) => e)) as RepublishRefusal
  expect(err).toBeInstanceOf(RepublishRefusal)
  expect(err.status).toBe(503)
  expect(err.code).toBe('link_unchecked')
})

test('a refusal without a code is code error, and a non-JSON body keeps the status', async () => {
  replies.push(json(503, { error: 'ghost.test asked us to wait. Try again in a minute.' }))
  const busy = (await testCandidate('jwt', 3, 9).catch((e: unknown) => e)) as RepublishRefusal
  expect(busy.code).toBe('error')
  expect(busy.message).toBe('ghost.test asked us to wait. Try again in a minute.')
  replies.push(() => new Response('<html>502</html>', { status: 502 }))
  const proxy = (await getSample('jwt', 3, 0).catch((e: unknown) => e)) as RepublishRefusal
  expect(proxy).toBeInstanceOf(RepublishRefusal)
  expect(proxy.status).toBe(502)
  expect(calls[1].url).toBe('https://api.example.com/api/migrations/3/sample?index=0')
})

test('listAllCandidates follows next until it is null', async () => {
  replies.push(
    json(200, { candidates: [{ id: 1 }, { id: 2 }], next: 'c1' }),
    json(200, { candidates: [{ id: 3 }], next: null }),
  )
  const all = await listAllCandidates('jwt', 3)
  expect(all.map((c) => c.id)).toEqual([1, 2, 3])
  expect(calls.map((c) => c.url)).toEqual([
    'https://api.example.com/api/migrations/3/candidates?limit=500',
    'https://api.example.com/api/migrations/3/candidates?limit=500&cursor=c1',
  ])
})

test('create 409 carries migrationId', async () => {
  replies.push(json(409, { error: 'This site already has a Re-publish.', migrationId: 4 }))
  const err = (await createMigration('jwt', {
    publicationSeedUid: '0xpub',
    sourceUrl: 'ghost.test',
  }).catch((e: unknown) => e)) as RepublishRefusal
  expect(err).toBeInstanceOf(RepublishRefusal)
  expect(err.status).toBe(409)
  expect(err.extra.migrationId).toBe(4)
})
