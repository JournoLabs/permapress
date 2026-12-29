// A web publish asks the API for an upload pass before it spends anything (0354).
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import type { PublishAuthorizationRequest } from '@seedprotocol/publish'

let desktop = false
let billing = '1'
mock.module('~/platform/runtimeEnv', () => ({
  isDesktopRuntime: () => desktop,
  readRuntimeEnv: (name: string) => (name === 'BILLING_ENABLED' ? billing : undefined),
}))
const { authorizePublish, setPublishSession } = await import('./publishPass')

type Call = { url: string; body: unknown; auth: string | null }
const realFetch = globalThis.fetch
let calls: Call[]
let capabilities: string[]
let answer: () => Response
let asked: number
let session: string | null
let unregister: () => void

beforeEach(() => {
  desktop = false
  billing = '1'
  calls = []
  capabilities = ['publish-allowance']
  answer = () => Response.json({ pass: 'p1', allowance: {} }, { status: 201 })
  asked = 0
  session = 'jwt'
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      auth: new Headers(init?.headers).get('Authorization'),
    })
    return String(input).endsWith('/api/version') ? Response.json({ capabilities }) : answer()
  }) as typeof fetch
  unregister = setPublishSession(async () => {
    asked++
    return session
  })
})
afterEach(() => {
  unregister()
  globalThis.fetch = realFetch
})

const request = (over: { uploadTo?: string; estimate?: () => Promise<unknown> } = {}) =>
  ({
    payment: { storage: { uploadTo: over.uploadTo ?? 'operator' } },
    getEstimate: over.estimate ?? (async () => ({ upload: { uploadBytes: 1234 } })),
  }) as unknown as PublishAuthorizationRequest
const authorize = async (over?: Parameters<typeof request>[0]) => authorizePublish(request(over))
const passes = () => calls.filter((c) => c.url.endsWith('/api/publish/passes'))

test('a signed-in publish gets a pass for its size', async () => {
  expect(await authorize()).toEqual({ token: 'p1' })
  expect(passes()).toEqual([{ url: '/api/publish/passes', body: { bytes: 1234 }, auth: 'Bearer jwt' }])
})

test('desktop, billing off and storage paid through Turbo ask for nothing', async () => {
  expect(await authorize({ uploadTo: 'turbo' })).toBe(true)
  desktop = true
  expect(await authorize()).toBe(true)
  desktop = false
  billing = '0'
  expect(await authorize()).toBe(true)
  expect(calls).toEqual([])
  expect(asked).toBe(0)
})

test('while the API has no allowance, nobody is asked to sign in', async () => {
  capabilities = ['billing']
  expect(await authorize()).toBe(true)
  expect(asked).toBe(0)
  expect(passes()).toEqual([])
})

test('a 404 for this wallet publishes without a pass', async () => {
  answer = () => Response.json({ detail: 'Not found.' }, { status: 404 })
  expect(await authorize()).toBe(true)
})

test('an estimate that fails, or has no size, sends none', async () => {
  await authorize({ estimate: () => Promise.reject(new Error('no prices')) })
  await authorize({ estimate: async () => ({}) })
  expect(passes().map((c) => c.body)).toEqual([{}, {}])
})

test('a publish that uploads nothing needs no pass, and nobody signs in for it', async () => {
  const estimate = async () => ({ upload: { uploadBytes: 0 }, arweave: { chargedBytes: 0 } })
  expect(await authorize({ estimate })).toBe(true)
  expect(asked).toBe(0)
  expect(passes()).toEqual([])
})

test('the size sent is what every upload of the publish will count for', async () => {
  await authorize({
    estimate: async () => ({ upload: { uploadBytes: 2000 }, arweave: { chargedBytes: 524_288 } }),
  })
  expect(passes()[0].body).toEqual({ bytes: 524_288 })
})

test('a publish over the allowance is refused in the API’s words', async () => {
  answer = () => Response.json({ error: 'This publish needs 12 MB.', code: 'allowance' }, { status: 403 })
  await expect(authorize()).rejects.toThrow('This publish needs 12 MB.')
})

const SIGN_IN = 'Sign in to publish. Nothing was uploaded.'

test('an author who doesn’t sign in is told to', async () => {
  session = null
  await expect(authorize()).rejects.toThrow(SIGN_IN)
  session = 'jwt'
  answer = () => Response.json({ error: 'Invalid token' }, { status: 401 })
  await expect(authorize()).rejects.toThrow(SIGN_IN)
  unregister()
  await expect(authorize()).rejects.toThrow(SIGN_IN)
})

test('an API that can’t answer says so', async () => {
  const unchecked =
    'We couldn’t check your publishing allowance, so nothing was uploaded. Try again.'
  answer = () => new Response('<html>', { status: 502 })
  await expect(authorize()).rejects.toThrow(unchecked)
  answer = () => Response.json({ detail: 'Request was throttled.' }, { status: 429 })
  await expect(authorize()).rejects.toThrow(unchecked)
  globalThis.fetch = (() => Promise.reject(new TypeError('Failed to fetch'))) as unknown as typeof fetch
  await expect(authorize()).rejects.toThrow(unchecked)
})

test('unregistering an old session leaves the newer one', async () => {
  const older = unregister
  unregister = setPublishSession(async () => 'jwt2')
  older()
  await authorize()
  expect(passes()[0].auth).toBe('Bearer jwt2')
})
