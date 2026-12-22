// Which failures the beta-signup handler answers 200 to without saving (honeypot, Gmail dots,
// garbage text) and which get an error status. Baserow is a stubbed fetch.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import type { APIContext } from 'astro'
import { issueFillToken } from './betaSignupGuard'

process.env.BASEROW_API_URL = 'http://127.0.0.1:9/'
process.env.BASEROW_DATABASE_TOKEN = 'test-token'
process.env.BASEROW_BETA_TABLE_ID = '42'
process.env.BETA_SIGNUP_SECRET = 'test-secret'

const { POST } = await import('../../pages/api/beta-signup')

const realFetch = globalThis.fetch
let saved: { url: string; body: unknown }[] = []
let baserowStatus = 200

beforeEach(() => {
  saved = []
  baserowStatus = 200
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    saved.push({ url: String(input), body: JSON.parse(String(init?.body)) })
    return new Response('{}', { status: baserowStatus })
  }) as typeof fetch
})

afterAll(() => {
  globalThis.fetch = realFetch
})

// The limiter allows five POSTs per IP per hour, so each request gets its own address.
let ip = 0
const filled = () => issueFillToken('test-secret', Date.now() - 10_000)
const valid = () => ({
  email: 'writer@example.com',
  platform: 'Substack',
  what: 'A weekly newsletter',
  issued: filled(),
})

async function post(
  body: unknown,
  headers: Record<string, string> = { origin: 'https://permapress.xyz' },
): Promise<{ status: number; json: Record<string, unknown> }> {
  ip += 1
  const request = new Request('https://permapress.xyz/api/beta-signup', {
    method: 'POST',
    headers: { 'x-forwarded-for': `198.51.100.${ip}`, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  const response = await POST({ request } as APIContext)
  return { status: response.status, json: (await response.json()) as Record<string, unknown> }
}

describe('POST /api/beta-signup', () => {
  test('a valid application is saved to Baserow and answered 200', async () => {
    const { status, json } = await post(valid())
    expect(status).toBe(200)
    expect(json).toEqual({ ok: true })
    expect(saved).toEqual([
      {
        url: 'http://127.0.0.1:9/api/database/rows/table/42/?user_field_names=true',
        body: { Email: 'writer@example.com', Platform: 'Substack', 'What you publish': 'A weekly newsletter' },
      },
    ])
  })

  describe('answered 200 without saving', () => {
    test('a filled honeypot', async () => {
      expect((await post({ ...valid(), company: 'Acme' })).status).toBe(200)
      expect(saved).toEqual([])
    })

    test('a Gmail address with many dots', async () => {
      expect((await post({ ...valid(), email: 'a.b.c.d.e1@gmail.com' })).status).toBe(200)
      expect(saved).toEqual([])
    })

    test('garbage in "what you publish"', async () => {
      expect((await post({ ...valid(), what: 'xKq81mZpLw0vTr' })).status).toBe(200)
      expect(saved).toEqual([])
    })
  })

  describe('answered with an error, without saving', () => {
    test('403 for a foreign origin', async () => {
      expect((await post(valid(), { origin: 'https://evil.example' })).status).toBe(403)
      expect(saved).toEqual([])
    })

    test('400 for a body that is not JSON', async () => {
      expect((await post('{not json')).status).toBe(400)
    })

    test('400 for a missing, tampered or too-fast fill token, with the wait message only for too fast', async () => {
      const missing = await post({ ...valid(), issued: undefined })
      expect(missing.status).toBe(400)
      expect(missing.json.error).toBe('Invalid request. Refresh the page and try again.')

      const tampered = await post({ ...valid(), issued: `${filled()}x` })
      expect(tampered.status).toBe(400)
      expect(tampered.json.error).toBe('Invalid request. Refresh the page and try again.')

      const fast = await post({ ...valid(), issued: issueFillToken('test-secret', Date.now()) })
      expect(fast.status).toBe(400)
      expect(fast.json.error).toBe('Please wait a moment and try again.')
      expect(saved).toEqual([])
    })

    test('400 for a bad email or an unknown platform', async () => {
      expect((await post({ ...valid(), email: 'not-an-email' })).status).toBe(400)
      expect((await post({ ...valid(), platform: 'Myspace' })).status).toBe(400)
      expect(saved).toEqual([])
    })

    test('429 after five POSTs from one address in an hour', async () => {
      const headers = { origin: 'https://permapress.xyz', 'x-forwarded-for': '192.0.2.1' }
      const statuses: number[] = []
      for (let i = 0; i < 6; i++) statuses.push((await post(valid(), headers)).status)
      expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
    })

    test('502 when Baserow refuses the row', async () => {
      baserowStatus = 500
      expect((await post(valid())).status).toBe(502)
    })
  })
})
