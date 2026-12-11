import { describe, expect, test } from 'bun:test'
import { attestationErrorRepeats, attestationWayOn } from './attestationFailure'

const coded = (code: string, name = 'ManagedAccountPublishError') => Object.assign(new Error(code), { name, code })

describe('attestation failures', () => {
  test('an open attempt offers only Retry, whatever the error', () => {
    expect(attestationWayOn({ error: coded('USEROP_REVERTED'), attemptOpen: true })).toEqual({
      retry: true,
      dismiss: false,
    })
  })

  test('an attempt still being read counts as open', () => {
    expect(attestationWayOn({ error: coded('USEROP_REVERTED'), attemptOpen: undefined })).toEqual({
      retry: true,
      dismiss: false,
    })
  })

  test('an error that repeats offers only Dismiss once no attempt is open', () => {
    expect(attestationWayOn({ error: coded('PUBLISH_PREFLIGHT_FAILED'), attemptOpen: false })).toEqual({
      retry: false,
      dismiss: true,
    })
  })

  test('any other error offers both once no attempt is open', () => {
    expect(attestationWayOn({ error: new Error('fetch failed'), attemptOpen: false })).toEqual({
      retry: true,
      dismiss: true,
    })
    expect(attestationWayOn({ error: coded('MANAGED_ACCOUNT_UNAVAILABLE'), attemptOpen: false })).toEqual({
      retry: true,
      dismiss: true,
    })
  })

  test('a saved run is read by its code', () => {
    expect(attestationErrorRepeats({ name: 'Error' }, 'MULTI_PUBLISH_NOT_ROUTED')).toBe(true)
    // Seed's `isRepeatingAttestationError` checks classes, which a restored run no longer has.
    expect(attestationErrorRepeats({ name: 'Error' }, 'USEROP_FAILED_NO_REASON')).toBe(true)
    expect(attestationErrorRepeats(undefined, 'ATTESTATION_RECORD_FAILED')).toBe(false)
  })

  test('a revert is found under a wrapping error', () => {
    const reverted = Object.assign(new Error('reverted'), { name: 'PublishTransactionRevertedError' })
    expect(attestationErrorRepeats(new Error('send failed', { cause: reverted }))).toBe(true)
  })
})
