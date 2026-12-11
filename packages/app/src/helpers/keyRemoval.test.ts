// 0301: the owner removes a key PermaPress no longer uses. The server closes a record only when
// the chain shows the key gone, so every wallet step is followed by a check, even a failed one.
import { describe, expect, test } from 'bun:test'
import type { KeyToRemove } from '~/helpers/autoPublishApi'
import { ApiError } from '~/helpers/permapressApi'
import { keyRemovalCopy, outcomeLine, removeKeys, revokeFor, type RemovalDeps } from './keyRemoval'

const MANAGED = '0x1234567890abcdef1234567890abcdef1234cdef'

function key(over: Partial<KeyToRemove> = {}): KeyToRemove {
  return {
    id: 1,
    managedAddress: MANAGED,
    sessionKeyAddress: '0x00000000000000000000000000000000000000dd',
    authorizationUid: '0x' + 'e'.repeat(64),
    expiresAt: '2027-01-30T12:00:00+00:00',
    checked: true,
    ...over,
  }
}

/** Revokes per id (throwing where asked) and answers checks from `closed`. */
function deps(opts: { throws?: number[]; closed?: Record<number, boolean>; unavailable?: number[] }) {
  const log: string[] = []
  const d: RemovalDeps = {
    revoke: async (k) => {
      log.push(`revoke ${k.id}`)
      if (opts.throws?.includes(k.id)) throw new Error('User rejected the request.')
    },
    check: async (id) => {
      log.push(`check ${id}`)
      if (opts.unavailable?.includes(id)) throw new ApiError('chain unavailable', 503)
      return { closed: opts.closed?.[id] ?? true }
    },
  }
  return { d, log }
}

describe('removeKeys', () => {
  test('removes each key in order', async () => {
    const { d, log } = deps({})
    expect(await removeKeys([key({ id: 1 }), key({ id: 2 })], d)).toEqual({ kind: 'done' })
    expect(log).toEqual(['revoke 1', 'check 1', 'revoke 2', 'check 2'])
  })

  test('wallet fails but the key is already gone: done', async () => {
    const { d, log } = deps({ throws: [1], closed: { 1: true } })
    expect(await removeKeys([key()], d)).toEqual({ kind: 'done' })
    expect(log).toEqual(['revoke 1', 'check 1'])
  })

  test('wallet fails and the key is still there: the wallet’s message, and the next key waits', async () => {
    const { d, log } = deps({ throws: [1], closed: { 1: false } })
    const out = await removeKeys([key({ id: 1 }), key({ id: 2 })], d)
    expect(out.kind).toBe('failed')
    expect(out.kind === 'failed' && out.message).toContain('rejected')
    expect(log).toEqual(['revoke 1', 'check 1'])
  })

  test('wallet succeeds but the key is still active: try again', async () => {
    const { d } = deps({ closed: { 1: false } })
    expect(await removeKeys([key()], d)).toEqual({
      kind: 'failed',
      message: 'Your wallet sent the removal, but the key is still on your account. Try again.',
    })
  })

  test('chain unreadable after the wallet succeeded: unconfirmed', async () => {
    const { d } = deps({ unavailable: [1] })
    expect(await removeKeys([key()], d)).toEqual({ kind: 'unconfirmed' })
  })

  test('chain unreadable after the wallet failed: the wallet’s message', async () => {
    const { d } = deps({ throws: [1], unavailable: [1] })
    const out = await removeKeys([key()], d)
    expect(out.kind === 'failed' && out.message).toContain('rejected')
  })
})

describe('revokeFor', () => {
  const UID_E = '0x' + 'e'.repeat(64)
  const UID_A = '0x' + 'a'.repeat(64)
  const UID_B = '0x' + 'b'.repeat(64)

  /** Seed's wallet steps, logged; `live` is what the indexer answers, `fail` what throws. */
  function seed(opts: { live?: string[] | Error; fail?: string[] } = {}) {
    const calls: string[] = []
    const sdk = {
      revokePublishAutomation: async (p: { authorizationUid: string }) => {
        calls.push(`revokePublishAutomation ${p.authorizationUid.slice(0, 4)}`)
        if (opts.fail?.includes('disconnect')) throw new Error('User rejected the request.')
      },
      removeAutomationSessionKey: async (p: { sessionKeyAddress: string }) => {
        calls.push(`removeAutomationSessionKey ${p.sessionKeyAddress.slice(-2)}`)
      },
      liveAuthorizationUids: async (p: { managedAddress: string; sessionKeyAddress: string }) => {
        calls.push(`lookup ${p.managedAddress.slice(-4)} ${p.sessionKeyAddress.slice(-2)}`)
        if (opts.live instanceof Error) throw opts.live
        return opts.live ?? []
      },
      revokeAuthorization: async (uid: string) => {
        calls.push(`revokeAuthorization ${uid.slice(0, 4)}`)
        if (opts.fail?.includes(uid)) throw new Error('revoke failed')
      },
    }
    return { sdk, calls }
  }

  test('with an authorization uid, the whole Seed disconnect, then nothing else live', async () => {
    const { sdk, calls } = seed()
    await revokeFor(key(), sdk)
    expect(calls).toEqual(['revokePublishAutomation 0xee', 'lookup cdef dd'])
  })

  test('without one, the session key, then every live authorization for it', async () => {
    const { sdk, calls } = seed({ live: [UID_A, UID_B] })
    await revokeFor(key({ authorizationUid: null }), sdk)
    expect(calls).toEqual([
      'removeAutomationSessionKey dd',
      'lookup cdef dd',
      'revokeAuthorization 0xaa',
      'revokeAuthorization 0xbb',
    ])
  })

  test('the uid the disconnect revoked is not revoked again, whatever the indexer still shows', async () => {
    const { sdk, calls } = seed({ live: [UID_E.toUpperCase().replace('0X', '0x'), UID_A] })
    await revokeFor(key(), sdk)
    expect(calls).toEqual(['revokePublishAutomation 0xee', 'lookup cdef dd', 'revokeAuthorization 0xaa'])
  })

  test('a failed revoke leaves the rest to go ahead, and the removal stands', async () => {
    const { sdk, calls } = seed({ live: [UID_A, UID_B], fail: [UID_A] })
    await revokeFor(key({ authorizationUid: null }), sdk)
    expect(calls.slice(-2)).toEqual(['revokeAuthorization 0xaa', 'revokeAuthorization 0xbb'])
  })

  test('an unreadable indexer leaves the removal standing', async () => {
    const { sdk, calls } = seed({ live: new Error('indexer down') })
    await revokeFor(key({ authorizationUid: null }), sdk)
    expect(calls).toEqual(['removeAutomationSessionKey dd', 'lookup cdef dd'])
  })

  test('a failed wallet step throws and looks nothing up', async () => {
    const { sdk, calls } = seed({ live: [UID_A], fail: ['disconnect'] })
    await expect(revokeFor(key(), sdk)).rejects.toThrow('rejected')
    expect(calls).toEqual(['revokePublishAutomation 0xee'])
  })
})

describe('keyRemovalCopy', () => {
  test('heading and dated body', () => {
    const c = keyRemovalCopy([key()], MANAGED)
    expect(c.heading).toBe('Remove PermaPress’s old Auto-publish key')
    expect(c.body).toBe(
      'PermaPress no longer uses the Auto-publish key it added to your account. Until you remove it, or until it expires on 30 January 2027, it can publish as you. It can’t move funds. Your wallet asks you to approve the removal.',
    )
    expect(c.canRemove).toBe(true)
    expect(c.account).toBeNull()
  })

  test('no expiry drops the date', () => {
    expect(keyRemovalCopy([key({ expiresAt: null })], MANAGED).body).toBe(
      'PermaPress no longer uses the Auto-publish key it added to your account. Until you remove it, it can publish as you. It can’t move funds. Your wallet asks you to approve the removal.',
    )
  })

  test('several keys name the latest expiry', () => {
    const body = keyRemovalCopy(
      [key({ id: 1, expiresAt: '2026-12-01T00:00:00+00:00' }), key({ id: 2 })],
      MANAGED,
    ).body
    expect(body).toContain('expires on 30 January 2027')
  })

  test('another account: no button, and the account named', () => {
    const c = keyRemovalCopy([key()], '0x9999999999999999999999999999999999999999')
    expect(c.canRemove).toBe(false)
    expect(c.account).toBe(
      'This key is on account 0x1234…cdef. Sign in with the wallet that owns that account to remove it.',
    )
  })

  test('the same account in another case still matches', () => {
    expect(keyRemovalCopy([key()], MANAGED.toUpperCase().replace('0X', '0x')).canRemove).toBe(true)
  })

  test('no wallet connected: no button, and the account to sign in with', () => {
    const c = keyRemovalCopy([key()], null)
    expect(c.canRemove).toBe(false)
    expect(c.account).toBe(
      'Sign in with the wallet that owns account 0x1234…cdef to remove this key.',
    )
  })

  test('account not resolved yet: no button and nothing said', () => {
    const c = keyRemovalCopy([key()], undefined)
    expect(c.canRemove).toBe(false)
    expect(c.account).toBeNull()
  })
})

describe('outcomeLine', () => {
  test('each outcome', () => {
    expect(outcomeLine({ kind: 'done' })).toBe('The old key is off your account.')
    expect(outcomeLine({ kind: 'unconfirmed' })).toBe(
      'Your wallet removed the key. PermaPress will confirm it the next time you open the app.',
    )
    expect(outcomeLine({ kind: 'failed', message: 'Nope.' })).toBe('Nope.')
  })
})
