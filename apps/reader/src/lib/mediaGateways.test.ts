import { afterEach, beforeEach, describe, expect, mock, setSystemTime, test } from 'bun:test'
import {
  beginGatewayHostHalfOpenProbe,
  resetGatewayCircuitBreakerForTests,
} from '@seedprotocol/arweave'
import { arweaveLinkTx, mediaReadBaseUrls, mediaRouteTx, resolveMedia } from './mediaGateways'

const TX = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde'
const OURS = 'https://api.example.com/api/seed-gateway'
const realFetch = globalThis.fetch

/** Answer each probe by read base; a base not listed throws as a network error would. */
function gateways(answers: Record<string, number>) {
  const seen: string[] = []
  globalThis.fetch = mock(async (input: string | URL | Request) => {
    const url = String(input)
    const base = url.slice(0, url.indexOf('/raw/'))
    seen.push(base)
    const status = answers[base]
    if (status === undefined) throw new TypeError('fetch failed')
    return new Response(status === 200 ? 'bytes' : null, { status })
  }) as unknown as typeof fetch
  return seen
}

beforeEach(() => {
  process.env.SEED_GATEWAY_READ_URL = `${OURS}/`
  resetGatewayCircuitBreakerForTests()
})

afterEach(() => {
  setSystemTime()
  globalThis.fetch = realFetch
  delete process.env.SEED_GATEWAY_READ_URL
})

describe('mediaReadBaseUrls', () => {
  test("our gateway first, then the SDK's public gateways", () => {
    expect(mediaReadBaseUrls()).toEqual([
      OURS,
      'https://arweave.net',
      'https://zigza.xyz',
      'https://ar.seedprotocol.io',
    ])
  })

  test('public gateways only when ours is unset', () => {
    delete process.env.SEED_GATEWAY_READ_URL
    expect(mediaReadBaseUrls()[0]).toBe('https://arweave.net')
  })
})

describe('resolveMedia', () => {
  test('an upload only our gateway has resolves there with one request', async () => {
    const seen = gateways({ [OURS]: 200 })
    expect(await resolveMedia(TX)).toEqual({ status: 'found', url: `${OURS}/raw/${TX}` })
    expect(seen).toEqual([OURS])
  })

  test('our gateway down: the next public gateway that has it', async () => {
    const seen = gateways({ 'https://arweave.net': 404, 'https://zigza.xyz': 200 })
    expect(await resolveMedia(TX)).toEqual({
      status: 'found',
      url: `https://zigza.xyz/raw/${TX}`,
    })
    expect(seen.slice(0, 3)).toEqual([OURS, 'https://arweave.net', 'https://zigza.xyz'])
  })

  test('attempt skips gateways that have it', async () => {
    gateways({ [OURS]: 200, 'https://arweave.net': 200, 'https://zigza.xyz': 200 })
    expect(await resolveMedia(TX, 1)).toEqual({
      status: 'found',
      url: `https://arweave.net/raw/${TX}`,
    })
  })

  test('missing only when every gateway answered 404', async () => {
    gateways(Object.fromEntries(mediaReadBaseUrls().map((base) => [base, 404])))
    expect(await resolveMedia(TX)).toEqual({ status: 'missing' })
    gateways({ [OURS]: 404 })
    expect(await resolveMedia(TX)).toEqual({ status: 'unavailable' })
  })
})

test('mediaRouteTx reads the tx from a route path', () => {
  expect(mediaRouteTx(`/media/${TX}`)).toBe(TX)
  expect(mediaRouteTx(`/media/${TX}?attempt=1`)).toBe(TX)
  expect(mediaRouteTx(`https://arweave.net/${TX}`)).toBeNull()
  expect(mediaRouteTx('/media/short')).toBeNull()
})

describe('arweaveLinkTx', () => {
  beforeEach(() => mediaReadBaseUrls())

  test('links to a whole transaction, in every form Query leaves them', () => {
    for (const url of [
      `ar://${TX}`,
      `https://arweave.net/${TX}`,
      `https://arweave.net/raw/${TX}`,
      `https://ar.seedprotocol.io/raw/${TX}`,
      `https://cdn.example.com/raw/${TX}`,
      `${OURS}/raw/${TX}`,
      // a `/{tx}` link Query moved onto our gateway, which the SDK doesn't parse
      `${OURS}/${TX}`,
    ]) {
      expect(arweaveLinkTx(url)).toBe(TX)
    }
  })

  test('null for anything after the id, and for /{tx} on an unknown host', () => {
    for (const url of [
      `https://arweave.net/${TX}/index.html`,
      `https://arweave.net/raw/${TX}?v=2`,
      `${OURS}/${TX}#top`,
      `https://example.com/${TX}`,
      'https://arweave.net/graphql',
    ]) {
      expect(arweaveLinkTx(url)).toBeNull()
    }
  })
})

describe('circuit breaker', () => {
  const ARWEAVE = 'https://arweave.net'

  test('one failure does not take a gateway out of rotation', async () => {
    gateways({ [OURS]: 404 })
    await resolveMedia(TX)
    const seen = gateways({ [OURS]: 404, [ARWEAVE]: 200 })
    expect(await resolveMedia(TX)).toEqual({ status: 'found', url: `${ARWEAVE}/raw/${TX}` })
    expect(seen).toContain(ARWEAVE)
  })

  test('too many requests is no failure: our gateway is asked again at once', async () => {
    gateways({ [OURS]: 429 })
    for (let i = 0; i < 4; i++) expect(await resolveMedia(TX)).toEqual({ status: 'unavailable' })
    gateways({ [OURS]: 200 })
    expect(await resolveMedia(TX)).toEqual({ status: 'found', url: `${OURS}/raw/${TX}` })
  })

  test('three failures open it for 15 s, then every request probes it', async () => {
    setSystemTime(new Date('2026-11-02T12:00:00Z'))
    gateways({ [OURS]: 404 })
    for (let i = 0; i < 3; i++) await resolveMedia(TX)
    let seen = gateways({ [OURS]: 404, [ARWEAVE]: 200 })
    expect(await resolveMedia(TX)).toEqual({ status: 'unavailable' })
    expect(seen).not.toContain(ARWEAVE)

    setSystemTime(new Date('2026-11-02T12:00:15Z'))
    // Another request's half-open probe is still in flight
    beginGatewayHostHalfOpenProbe(ARWEAVE)
    seen = gateways({ [OURS]: 404, [ARWEAVE]: 200 })
    expect(await resolveMedia(TX)).toEqual({ status: 'found', url: `${ARWEAVE}/raw/${TX}` })
    expect(seen).toContain(ARWEAVE)
  })
})
