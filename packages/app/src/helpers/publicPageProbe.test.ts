import { afterEach, describe, expect, test } from 'bun:test'
import {
  MAX_ASKING,
  PROBE_RECENT_MS,
  askHost,
  isRecent,
  probeDelay,
  probeUrl,
  readHostAnswer,
} from './publicPageProbe'

const HOST = 'https://permapress.xyz'
const UID = `0x${'b67bddbd'.padEnd(64, '0')}`

describe('readHostAnswer (0290)', () => {
  test('ready uses the host’s canonical path', () => {
    expect(readHostAnswer(HOST, { ready: true, path: '/the-ledger-a56acdac/the-bond-b67bddbd' })).toEqual({
      kind: 'ready',
      url: 'https://permapress.xyz/the-ledger-a56acdac/the-bond-b67bddbd',
    })
  })
  test('not ready keeps asking; anything that is not the probe’s answer is unreadable', () => {
    expect(readHostAnswer(HOST, { ready: false })).toEqual({ kind: 'not_yet' })
    expect(readHostAnswer(HOST, null)).toEqual({ kind: 'unreadable' })
    expect(readHostAnswer(HOST, { error: 'post must be a full seed uid.' })).toEqual({ kind: 'unreadable' })
  })
  test('a path that is not a path on this host is not ready', () => {
    expect(readHostAnswer(HOST, { ready: true, path: 'https://elsewhere.example/x' })).toEqual({ kind: 'not_yet' })
    expect(readHostAnswer(HOST, { ready: true, path: '//elsewhere.example/x' })).toEqual({ kind: 'not_yet' })
  })
})

describe('askHost', () => {
  const realFetch = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = realFetch
  })

  test('asks the probe uncached and reads its answer', async () => {
    const asked: { url: string; cache?: RequestCache }[] = []
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      asked.push({ url, cache: init?.cache })
      return new Response(JSON.stringify({ ready: true, path: '/posts/the-bond-b67bddbd' }), { status: 200 })
    }) as typeof fetch
    expect(await askHost(`${HOST}/`, UID)).toEqual({ kind: 'ready', url: `${HOST}/posts/the-bond-b67bddbd` })
    expect(asked).toEqual([{ url: probeUrl(HOST, UID), cache: 'no-store' }])
    expect(asked[0].url).toBe(`${HOST}/posts/live?post=${UID}`)
  })

  test('a failed request is unreadable; an abort is thrown', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    expect(await askHost(HOST, UID)).toEqual({ kind: 'unreadable' })
    const controller = new AbortController()
    controller.abort()
    await expect(askHost(HOST, UID, controller.signal)).rejects.toThrow()
  })

  test('only so many asks are out at once; the rest go in order, and one that leaves is skipped', async () => {
    const out: { url: string; answer: () => void }[] = []
    globalThis.fetch = ((url: string) =>
      new Promise<Response>((resolve) => {
        out.push({ url, answer: () => resolve(new Response('{"ready":false}', { status: 404 })) })
      })) as unknown as typeof fetch
    const uid = (n: number) => `0x${String(n).padStart(64, '0')}`
    const gone = new AbortController()
    const asks = Array.from({ length: MAX_ASKING + 3 }, (_, n) =>
      askHost(HOST, uid(n), n === MAX_ASKING ? gone.signal : undefined).catch(() => 'left'),
    )
    const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
    await settle()
    expect(out).toHaveLength(MAX_ASKING)
    gone.abort()
    out[0]!.answer()
    await settle()
    expect(out.map((o) => o.url).slice(MAX_ASKING)).toEqual([probeUrl(HOST, uid(MAX_ASKING + 1))])
    for (let i = 1; i < MAX_ASKING + 2; i++) {
      out[i]!.answer()
      await settle()
    }
    expect(await Promise.all(asks)).toEqual(
      asks.map((_, n) => (n === MAX_ASKING ? 'left' : { kind: 'not_yet' })),
    )
    // Every turn was handed back.
    const after = askHost(HOST, UID)
    await settle()
    expect(out).toHaveLength(MAX_ASKING + 3)
    out.at(-1)!.answer()
    await after
  })
})

describe('probe pacing', () => {
  test('asks at once, backs off, then holds steady', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(probeDelay)).toEqual([0, 2000, 3000, 5000, 8000, 10000, 10000])
  })
  test('only recent pages are asked about', () => {
    const now = Date.UTC(2026, 10, 8, 12)
    expect(isRecent([now - 60_000], now)).toBe(true)
    expect(isRecent([now - PROBE_RECENT_MS - 1], now)).toBe(false)
    expect(isRecent([new Date(now - 60_000).toISOString()], now)).toBe(true)
    // A run created long ago that the worker claimed a minute ago is recent.
    expect(isRecent([new Date(now - 2 * PROBE_RECENT_MS).toISOString(), null, now - 60_000], now)).toBe(true)
    expect(isRecent([null, undefined, 'not a date'], now)).toBe(false)
  })
})
