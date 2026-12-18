// `/@{handle}`'s resolve step (0281): the API's answer over a stubbed fetch, then the seed read
// over a stubbed Query. Every unclear answer is a miss or `unavailable`, never a page.
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { SeedRecord } from './query'

const uid = (n: number) => `0x${n.toString(16).padStart(64, '0')}`
const seeds = new Map<string, SeedRecord>()
const add = (seedUid: string, schemaName: string) =>
  seeds.set(seedUid.toLowerCase(), { seedUid, schemaName, data: {} } as unknown as SeedRecord)

mock.module('./query', () => ({
  siteGetSeed: async (u: string) => seeds.get(u.toLowerCase()) ?? null,
}))

const { handleApiOrigin, handleFromParam, handlePathForSegment, lookupHandle, resolveHandle } = await import(
  './handles'
)

const ORIGIN = 'https://api.example.test'
let requested: string[] = []

/** A fetch that answers the resolve call from `answers`, by handle. */
function api(answers: Record<string, { status: number; body?: unknown } | 'hang' | 'refuse'>) {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    requested.push(url)
    const handle = decodeURIComponent(url.split('/api/handles/')[1]!.replace(/\/resolve$/, ''))
    const answer = answers[handle] ?? { status: 404 }
    if (answer === 'refuse') throw new TypeError('fetch failed')
    if (answer === 'hang') {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
      })
    }
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch
}

beforeEach(() => {
  seeds.clear()
  requested = []
})

describe('handleFromParam', () => {
  test('lowercases', () => {
    expect(handleFromParam('KAxline')).toBe('kaxline')
  })

  test('takes a percent-encoded @, as a client that encodes it sends', () => {
    expect(handleFromParam('%40kaxline')).toBe('kaxline')
    expect(handleFromParam('@kaxline')).toBe('kaxline')
  })

  test('refuses what 0283 could never allow, before any request', () => {
    for (const bad of [undefined, '', 'ab', 'a'.repeat(31), 'the_ledger', 'a/b', '%E0%A4%A']) {
      expect(handleFromParam(bad)).toBeNull()
    }
  })
})

describe('handlePathForSegment', () => {
  test("an encoded @ that reached [pub] goes to the handle's path", () => {
    expect(handlePathForSegment('%40KAxline')).toBe('/@kaxline')
    expect(handlePathForSegment('@kaxline')).toBe('/@kaxline')
  })

  test("a publication's segment, or an @ with no possible handle, stays where it is", () => {
    expect(handlePathForSegment('the-ledger-aaaaaaaa')).toBeNull()
    expect(handlePathForSegment('%40a_b')).toBeNull()
  })
})

describe('handleApiOrigin', () => {
  test('PERMAPRESS_API_URL, reduced to its origin', () => {
    expect(handleApiOrigin({ PERMAPRESS_API_URL: 'https://api.example.test/' })).toBe(ORIGIN)
  })

  test("falls back to the gateway's origin, which the same API serves", () => {
    expect(
      handleApiOrigin({ SEED_GATEWAY_READ_URL: 'https://api.example.test/api/seed-gateway' }),
    ).toBe(ORIGIN)
  })

  test('neither set, or malformed: null', () => {
    expect(handleApiOrigin({})).toBeNull()
    expect(handleApiOrigin({ PERMAPRESS_API_URL: 'not a url' })).toBeNull()
  })
})

describe('lookupHandle', () => {
  test('no origin: a miss, with no request', async () => {
    expect(await lookupHandle('kaxline', { origin: null, fetch: api({}) })).toEqual({ status: 'not_found' })
    expect(requested).toEqual([])
  })

  test("calls the API's resolve path", async () => {
    await lookupHandle('kaxline', { origin: ORIGIN, fetch: api({}) })
    expect(requested).toEqual([`${ORIGIN}/api/handles/kaxline/resolve`])
  })

  test('a 404 is a miss', async () => {
    expect(await lookupHandle('nobody', { origin: ORIGIN, fetch: api({}) })).toEqual({ status: 'not_found' })
  })

  test('a 5xx, a refused connection or a malformed body is unavailable', async () => {
    const fetch = api({
      broken: { status: 502 },
      garbled: { status: 200, body: { seedUid: 'nope', schema: 'publication' } },
      post: { status: 200, body: { seedUid: uid(1), schema: 'post' } },
      down: 'refuse',
    })
    for (const handle of ['broken', 'garbled', 'post', 'down']) {
      expect(await lookupHandle(handle, { origin: ORIGIN, fetch })).toEqual({ status: 'unavailable' })
    }
  })

  test('the all-zero uid is unavailable, as imprint\'s isSeedUid rules', async () => {
    const fetch = api({ zero: { status: 200, body: { seedUid: uid(0), schema: 'publication' } } })
    expect(await lookupHandle('zero', { origin: ORIGIN, fetch })).toEqual({ status: 'unavailable' })
  })

  test('a uid with surrounding whitespace is read trimmed', async () => {
    const fetch = api({ padded: { status: 200, body: { seedUid: ` ${uid(7)}\n`, schema: 'identity' } } })
    expect(await lookupHandle('padded', { origin: ORIGIN, fetch })).toEqual({
      status: 'ok',
      seedUid: uid(7),
      schema: 'identity',
    })
  })

  test('an API slower than the timeout is unavailable', async () => {
    const started = performance.now()
    const result = await lookupHandle('slow', { origin: ORIGIN, fetch: api({ slow: 'hang' }), timeoutMs: 50 })
    expect(result).toEqual({ status: 'unavailable' })
    expect(performance.now() - started).toBeLessThan(1000)
  })
})

describe('resolveHandle', () => {
  const answers = {
    ledger: { status: 200, body: { seedUid: uid(1), schema: 'publication' } },
    ana: { status: 200, body: { seedUid: uid(2), schema: 'identity' } },
    work: { status: 200, body: { seedUid: uid(3), schema: 'portfolio' } },
    gone: { status: 200, body: { seedUid: uid(4), schema: 'publication' } },
    mislabelled: { status: 200, body: { seedUid: uid(5), schema: 'identity' } },
  }

  test.each([
    ['ledger', 'publication', 1],
    ['ana', 'identity', 2],
    ['work', 'portfolio', 3],
  ] as const)('/@%s opens its %s', async (handle, schema, n) => {
    add(uid(n), schema)
    const result = await resolveHandle(handle, { origin: ORIGIN, fetch: api(answers) })
    expect(result.status).toBe('ok')
    if (result.status !== 'ok') return
    expect(result.schema).toBe(schema)
    expect(result.seed.seedUid).toBe(uid(n))
  })

  test('a revoked target, which getSeed no longer returns, is a miss (0081)', async () => {
    expect(await resolveHandle('gone', { origin: ORIGIN, fetch: api(answers) })).toEqual({ status: 'not_found' })
  })

  test("a seed whose schema isn't the one the API recorded is a miss", async () => {
    add(uid(5), 'publication')
    expect(await resolveHandle('mislabelled', { origin: ORIGIN, fetch: api(answers) })).toEqual({
      status: 'not_found',
    })
  })

  test('the API down is unavailable, never a page', async () => {
    add(uid(1), 'publication')
    expect(await resolveHandle('ledger', { origin: ORIGIN, fetch: api({ ledger: 'refuse' }) })).toEqual({
      status: 'unavailable',
    })
  })

  test('an impossible handle is a miss without asking the API', async () => {
    expect(await resolveHandle('a_b', { origin: ORIGIN, fetch: api(answers) })).toEqual({ status: 'not_found' })
    expect(requested).toEqual([])
  })
})
