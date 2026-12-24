// useRepublish: a map save reads the lists again though no count moved, and reads nobody pressed
// for never ask the newly connected account to sign in.
import { afterEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  navigator: dom.window.navigator,
  HTMLElement: dom.window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
})

const React = await import('react')
const { act } = React
const { migration } = await import('~/helpers/republishTestData')

const WALLET = '0xabcdef0123456789abcdef0123456789abcdef01'
const jwt = (sub: string) => `h.${btoa(JSON.stringify({ sub }))}.s`

let session: { token: string | null; sessionAddress: string | null } = { token: jwt(WALLET), sessionAddress: WALLET }
let ensured = 0
const calls: string[] = []

// The real context keeps one ensureSession per session; a new one each render would loop.
const ensureSession = async () => {
  ensured++
  return session.token
}
let value = { ...session, ensureSession }
mock.module('~/billing/BillingSessionContext', () => ({
  useBillingSession: () => (value.token === session.token ? value : (value = { ...session, ensureSession })),
}))
mock.module('~/helpers/republishApi', () => ({
  RepublishRefusal: class extends Error {},
  listMigrations: async () => {
    calls.push('migrations')
    return [migration(), migration({ id: 2, status: 'cancelled', createdAt: '2026-12-01T00:00:00Z' })]
  },
  getMigration: async () => migration(),
  listAllCandidates: async () => {
    calls.push('candidates')
    return []
  },
  listTests: async () => {
    calls.push('tests')
    return []
  },
}))

const { createRoot } = await import('react-dom/client')
const { useRepublish } = await import('./useRepublish')

let latest: ReturnType<typeof useRepublish> | null = null
let root: ReturnType<typeof createRoot> | null = null
const Harness = () => {
  latest = useRepublish({ pipelineId: 9, enabled: true })
  return null
}
async function render() {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(React.createElement(Harness)))
  await act(async () => new Promise((r) => setTimeout(r, 10)))
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  latest = null
  calls.length = 0
  ensured = 0
  session = { token: jwt(WALLET), sessionAddress: WALLET }
})

test('a map save reads the tests again though no count moved', async () => {
  await render()
  expect(calls.filter((c) => c === 'tests')).toHaveLength(1)
  await act(async () => {
    await latest!.refresh()
  })
  // Same counts: the plain refresh doesn't read the lists.
  expect(calls.filter((c) => c === 'tests')).toHaveLength(1)
  await act(async () => {
    await latest!.reread()
  })
  expect(calls.filter((c) => c === 'tests')).toHaveLength(2)
})

test("after the account changes, a background read asks no one to sign in and keeps the wallet", async () => {
  await render()
  expect(latest!.wallet).toBe(WALLET)
  const before = ensured
  session = { token: null, sessionAddress: null }
  await act(async () => root!.render(React.createElement(Harness)))
  calls.length = 0
  await act(async () => {
    await latest!.refresh()
    await latest!.peekApproval()
  })
  expect(ensured).toBe(before)
  expect(calls).toEqual([])
})

test('a failed retry says why on this tab, and a later poll leaves it there', async () => {
  await render()
  calls.length = 0
  await act(async () => {
    await latest!.retryRuns([7], async () => {
      throw new Error('Resume the Re-publish to try this post again.')
    })
  })
  expect(latest!.error).toBe('Resume the Re-publish to try this post again.')
  expect(latest!.busy).toBe(false)
  expect(latest!.retryingRunId).toBeNull()
  expect(calls).toEqual([])
  await act(async () => {
    await latest!.refresh()
  })
  expect(latest!.error).toBe('Resume the Re-publish to try this post again.')
})

test('Try again for several says how many failed, and reads the posts again', async () => {
  await render()
  calls.length = 0
  const tried: number[] = []
  await act(async () => {
    await latest!.retryRuns([7, 8, 9], async (_token, id) => {
      tried.push(id)
      if (id !== 8) throw new Error(`No ${id}`)
    })
  })
  expect(tried).toEqual([7, 8, 9])
  expect(latest!.error).toBe("2 of 3 posts couldn't be tried again. No 7")
  expect(calls).toContain('candidates')
})

test('a failed key setup says why on this tab, and the next action clears it', async () => {
  await render()
  await act(async () => {
    await latest!.perform(async () => {
      throw new Error('You declined the signature.')
    })
  })
  expect(latest!.error).toBe('You declined the signature.')
  calls.length = 0
  await act(async () => {
    await latest!.perform(async () => undefined)
  })
  expect(latest!.error).toBeNull()
  expect(calls).toContain('tests')
})

test("every Re-publish of the pipeline is named, for the runs of one that isn't open", async () => {
  await render()
  expect(latest!.migration?.id).toBe(3)
  expect(latest!.migrations.map((m) => [m.id, m.status])).toEqual([
    [3, 'ready'],
    [2, 'cancelled'],
  ])
})
