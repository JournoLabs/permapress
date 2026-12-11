// Start fresh resets Seed's local data in-page and mounts the app again, without a reload. When
// something is left behind it stops there and reports it.
import { beforeEach, expect, mock, test } from 'bun:test'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
Object.assign(globalThis, {
  window: dom.window,
  navigator: dom.window.navigator,
  localStorage: dom.window.localStorage,
  sessionStorage: dom.window.sessionStorage,
})

type ResetResult = { deleted: string[]; failed: { path: string; error: string }[] }
let resetResult: ResetResult | Error = { deleted: [], failed: [] }
const resetCalls: unknown[] = []
mock.module('@seedprotocol/sdk', () => ({
  getClient: () => ({
    resetLocalData: async (options: unknown) => {
      resetCalls.push(options)
      if (resetResult instanceof Error) throw resetResult
      return resetResult
    },
  }),
}))
let walletSessionsCleared = 0
mock.module('@seedprotocol/publish/thirdweb', () => ({
  clearInAppPublishSession: () => {
    walletSessionsCleared++
  },
}))
const databasesDeleted: string[] = []
mock.module('dexie', () => ({
  default: {
    delete: async (name: string) => {
      databasesDeleted.push(name)
    },
  },
}))
mock.module('~/helpers/chain', () => ({ getSeedChainConfig: () => ({ filesDir: '.seed-test' }) }))
mock.module('~/helpers/betaAccess', () => ({ BETA_JWT_STORAGE_KEY: 'beta-token' }))

const { getStartFreshState, setStartFreshRestart, startFresh, startFreshRestarted } = await import(
  './startFresh'
)

let restarts = 0
setStartFreshRestart(() => {
  restarts++
})

beforeEach(() => {
  resetResult = { deleted: [], failed: [] }
  resetCalls.length = 0
  walletSessionsCleared = 0
  databasesDeleted.length = 0
  restarts = 0
  startFreshRestarted()
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem('beta-token', 'jwt')
  localStorage.setItem('seed_sdk_service_db', '{}')
  sessionStorage.setItem('anything', '1')
})

test('deletes this chain’s filesDir, the stored session and the runs, keeps the beta token, and restarts', async () => {
  resetResult = { deleted: ['.seed-test/db/seed.db', '.seed-test'], failed: [] }
  await startFresh()

  expect(resetCalls).toEqual([{ filesDir: '.seed-test' }])
  expect(walletSessionsCleared).toBe(1)
  expect(databasesDeleted).toEqual(['permapress-runs'])
  expect(localStorage.getItem('beta-token')).toBe('jwt')
  expect(localStorage.getItem('seed_sdk_service_db')).toBeNull()
  expect(sessionStorage.length).toBe(0)
  expect(restarts).toBe(1)
  expect(getStartFreshState()).toEqual({ phase: 'restarting' })

  startFreshRestarted()
  expect(getStartFreshState()).toEqual({ phase: 'idle' })
})

test('what the reset could not delete is reported, and the app does not restart', async () => {
  resetResult = {
    deleted: [],
    failed: [{ path: '.seed-test/db/seed.db', error: 'NoModificationAllowedError: locked' }],
  }
  await startFresh()

  expect(restarts).toBe(0)
  expect(getStartFreshState()).toEqual({
    phase: 'incomplete',
    failed: ['.seed-test/db/seed.db: NoModificationAllowedError: locked'],
  })
  // The rest is still cleared, so Start fresh again has only the leftovers to delete.
  expect(localStorage.getItem('seed_sdk_service_db')).toBeNull()
})

test('a reset that throws is reported like a file it could not delete', async () => {
  resetResult = new Error('worker gone')
  await startFresh()

  expect(restarts).toBe(0)
  expect(getStartFreshState()).toEqual({ phase: 'incomplete', failed: ['seed: worker gone'] })
})

test('Start fresh again after a partial reset can complete', async () => {
  resetResult = { deleted: [], failed: [{ path: '.seed-test/db', error: 'busy' }] }
  await startFresh()
  expect(getStartFreshState().phase).toBe('incomplete')

  resetResult = { deleted: ['.seed-test/db'], failed: [] }
  await startFresh()
  expect(restarts).toBe(1)
  expect(getStartFreshState().phase).toBe('restarting')
})
