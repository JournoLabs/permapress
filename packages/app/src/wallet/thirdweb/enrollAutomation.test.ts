// 0301: a key support revoked as exposed must not go back on the account. Enrollment reads the
// grant again right before it installs the key, and stops when it was revoked or replaced.
import { beforeEach, expect, mock, test } from 'bun:test'
import type { FeedAutomationGrantResponse } from '~/helpers/autoPublishApi'

const MANAGED = '0x1234567890abcdef1234567890abcdef1234cdef'
const KEY = '0x00000000000000000000000000000000000000dd'

const calls: string[] = []
let current: FeedAutomationGrantResponse

const prepared = (): FeedAutomationGrantResponse => ({
  managedAddress: MANAGED,
  sessionKeyAddress: KEY,
  status: 'pending_enroll',
  needsEnroll: true,
})

mock.module('@seedprotocol/publish', () => ({
  getPublishConfig: () => ({ modularAccountModuleContract: undefined }),
}))
mock.module('@seedprotocol/publish/thirdweb', () => ({
  ensureManagedAccountReady: async () => ({ kind: 'ready', managedAddress: MANAGED }),
  getConnectedManagedAccountAddress: async () => MANAGED,
  enrollPublishAutomation: async () => {
    calls.push('enroll')
    return { authorization: { uid: '0x' + 'a'.repeat(64) } }
  },
}))
mock.module('~/helpers/automationSchemas', () => ({ ensureAutomationSchemas: async () => {} }))
mock.module('~/wallet/thirdweb/appChain', () => ({ getAppChain: () => ({ id: 11155420 }) }))
mock.module('~/helpers/autoPublishApi', () => ({
  prepareAutomationGrant: async () => {
    calls.push('prepare')
    return prepared()
  },
  fetchAutomationGrant: async () => {
    calls.push('fetch')
    return current
  },
  confirmAutomationGrant: async () => {
    calls.push('confirm')
    return { ...prepared(), status: 'active', needsEnroll: false }
  },
}))

const { enrollAutomation } = await import('./enrollAutomation')

beforeEach(() => {
  calls.length = 0
  current = prepared()
})

test('reads the grant again, then enrolls and confirms', async () => {
  const out = await enrollAutomation('token')
  expect(out.status).toBe('active')
  expect(calls).toEqual(['prepare', 'fetch', 'enroll', 'confirm'])
})

test('a grant revoked after prepare installs nothing', async () => {
  current = { ...prepared(), status: 'revoked' }
  await expect(enrollAutomation('token')).rejects.toThrow('turned off')
  expect(calls).toEqual(['prepare', 'fetch'])
})

test('a key another tab replaced installs nothing', async () => {
  current = { ...prepared(), sessionKeyAddress: '0x00000000000000000000000000000000000000ee' }
  await expect(enrollAutomation('token')).rejects.toThrow('Try again')
  expect(calls).toEqual(['prepare', 'fetch'])
})

test('an address in another case is the same key', async () => {
  current = { ...prepared(), sessionKeyAddress: KEY.toUpperCase().replace('0X', '0x') }
  await enrollAutomation('token')
  expect(calls).toContain('enroll')
})
