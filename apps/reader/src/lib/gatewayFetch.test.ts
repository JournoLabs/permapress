import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { resetGatewayCircuitBreakerForTests } from '@seedprotocol/arweave'
import { installGatewayFetch } from './gatewayFetch'
import { resolveMedia } from './mediaGateways'

const TX = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde'
const OURS = 'https://api.example.com/api/seed-gateway'
const READER = 'https://api.example.com/api/reader-gateway'
const SECRET = 'made-up-reader-secret'
const realFetch = globalThis.fetch

type Sent = { url: string; init?: RequestInit; authorization: string | null }

/** Stands in for the network, under the wrapper. Answers with `status(url)`. */
function network(status: (url: string) => number = () => 200): Sent[] {
  const sent: Sent[] = []
  globalThis.fetch = mock(async (input: string | URL | Request, init?: RequestInit) => {
    const authorization = new Headers(init?.headers).get('authorization')
    sent.push({ url: String(input), init, authorization })
    return new Response(null, { status: status(String(input)) })
  }) as unknown as typeof fetch
  installGatewayFetch()
  return sent
}

beforeEach(() => {
  process.env.SEED_GATEWAY_READ_URL = `${OURS}/`
  process.env.READER_GATEWAY_SECRET = SECRET
  resetGatewayCircuitBreakerForTests()
})

afterEach(() => {
  globalThis.fetch = realFetch
  delete process.env.SEED_GATEWAY_READ_URL
  delete process.env.READER_GATEWAY_SECRET
})

describe('installGatewayFetch', () => {
  test("a read of our gateway goes to the Reader's path, with the secret", async () => {
    const sent = network()
    const { signal } = new AbortController()
    await fetch(`${OURS}/raw/${TX}?v=1`, {
      signal,
      headers: { Accept: 'text/html' },
    })
    await fetch(new URL(`${OURS}/${TX}`), { method: 'HEAD' })
    expect(sent.map(({ url }) => url)).toEqual([`${READER}/raw/${TX}?v=1`, `${READER}/${TX}`])
    expect(sent.map(({ authorization }) => authorization)).toEqual([
      `Bearer ${SECRET}`,
      `Bearer ${SECRET}`,
    ])
    expect(sent[0].init?.signal).toBe(signal)
    expect(new Headers(sent[0].init?.headers).get('accept')).toBe('text/html')
    expect(sent[1].init?.method).toBe('HEAD')
  })

  test('nothing else is changed or given the secret', async () => {
    const sent = network()
    const others: [string, RequestInit?][] = [
      [`${OURS}/graphql`, { method: 'POST', body: '{}' }],
      [`https://arweave.net/raw/${TX}`],
      [`https://api.example.com.evil.test/api/seed-gateway/raw/${TX}`],
      [`http://api.example.com/api/seed-gateway/raw/${TX}`],
      [`https://api.example.com/api/seed-gateway-other/raw/${TX}`],
      ['https://api.example.com/api/handles/keith/resolve'],
      [`${OURS}/../handles/raw/${TX}`],
    ]
    for (const [url, init] of others) await fetch(url, init)
    expect(sent.map(({ url }) => url)).toEqual(others.map(([url]) => url))
    expect(sent.every(({ authorization }) => authorization === null)).toBe(true)
  })

  test('a refused secret: the public path, one log line, and no secret in it', async () => {
    const logged = spyOn(console, 'error').mockImplementation(() => {})
    try {
      const sent = network((url) => (url.startsWith(READER) ? 401 : 200))
      const { signal } = new AbortController()
      expect((await fetch(`${OURS}/raw/${TX}`, { signal })).status).toBe(200)
      expect(sent.map(({ url }) => url)).toEqual([`${READER}/raw/${TX}`, `${OURS}/raw/${TX}`])
      expect(sent[1].authorization).toBeNull()
      expect(sent[1].init?.signal).toBe(signal)
      expect(logged).toHaveBeenCalledTimes(1)
      expect(JSON.stringify(logged.mock.calls)).not.toContain(SECRET)
    } finally {
      logged.mockRestore()
    }
  })

  test("a secret that can't be a header is left out, and reads go on", async () => {
    process.env.READER_GATEWAY_SECRET = 'two\nlines'
    const sent = network()
    expect((await fetch(`${OURS}/raw/${TX}`)).status).toBe(200)
    expect(sent[0]).toMatchObject({ url: `${OURS}/raw/${TX}`, authorization: null })
  })

  test('without a secret, or with a base on another path, nothing changes', async () => {
    delete process.env.READER_GATEWAY_SECRET
    let sent = network()
    await fetch(`${OURS}/raw/${TX}`)
    expect(sent[0]).toMatchObject({
      url: `${OURS}/raw/${TX}`,
      authorization: null,
    })

    process.env.READER_GATEWAY_SECRET = SECRET
    process.env.SEED_GATEWAY_READ_URL = 'https://gateway.example.com'
    sent = network()
    await fetch(`https://gateway.example.com/raw/${TX}`)
    expect(sent[0]).toMatchObject({
      url: `https://gateway.example.com/raw/${TX}`,
      authorization: null,
    })
  })

  test('installing again wraps once', async () => {
    const sent = network()
    const wrapped = globalThis.fetch
    installGatewayFetch()
    expect(globalThis.fetch).toBe(wrapped)
    await fetch(`${OURS}/raw/${TX}`)
    expect(sent).toHaveLength(1)
  })
})

test('a media redirect names the public path, though the Reader asked on its own', async () => {
  const sent = network()
  expect(await resolveMedia(TX)).toEqual({
    status: 'found',
    url: `${OURS}/raw/${TX}`,
  })
  expect(sent.map(({ url }) => url)).toEqual([`${READER}/raw/${TX}`])
})
