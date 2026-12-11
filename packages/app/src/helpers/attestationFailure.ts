import { isRepeatingAttestationError, PublishManager } from '@seedprotocol/publish'
import { findOpenPublishAttempts, updatePublishAttempt } from '@seedprotocol/sdk'

/**
 * What an author can do with a run that stopped while attesting (0275). Seed sends every
 * attestation error to a state that waits for Retry; the app decides which of Retry and Dismiss to
 * offer. The seed's open attempt decides whether Dismiss is safe: while one is open, its transaction
 * may still land, and only Retry checks the chain before sending again. The error decides whether
 * Retry can help.
 */
export type AttestationWayOn = {
  retry: boolean
  dismiss: boolean
}

/**
 * Errors that repeat on Retry: the send was refused before it left, or the transaction reverted.
 * Seed's `isRepeatingAttestationError` classifies a live error by class, so it misses a run restored
 * from the database, which keeps only `errorCode`. The codes below cover that: Seed's list first,
 * then the ones 0275 adds. Names cover errors without a code.
 */
const ENDS_THE_RUN_CODES = new Set([
  'PUBLISH_PREFLIGHT_FAILED',
  'MULTI_PUBLISH_NOT_ROUTED',
  'PUBLISH_TOO_LARGE',
  'USEROP_REVERTED',
  'USEROP_FAILED_NO_REASON',
  'MANAGED_ACCOUNT_NOT_DEPLOYED',
  'EXECUTOR_MODULE_NOT_INSTALLED',
  'AUTOMATION_UNSUPPORTED_ACCOUNT',
  'EIP7702_MODULAR_NOT_UPGRADED',
  'EAS_SCHEMAS_NOT_REGISTERED',
  'UPLOAD_CHANGED_DURING_PUBLISH',
])

const ENDS_THE_RUN_NAMES = new Set([
  'PublishTransactionRevertedError',
  'PublishChainConfigError',
  'PublishNonceKeyError',
])

/** The error and its causes, as Seed's `attemptStatusAfterFailedSend` walks them. */
function errorChain(error: unknown): { name?: unknown; code?: unknown }[] {
  const chain: { name?: unknown; code?: unknown }[] = []
  for (let cur = error; cur != null && typeof cur === 'object' && chain.length < 8; ) {
    chain.push(cur as { name?: unknown; code?: unknown })
    cur = (cur as { cause?: unknown }).cause
  }
  return chain
}

/** True when Retry would hit the same error again. */
export function attestationErrorRepeats(error: unknown, errorCode?: string | null): boolean {
  if (errorCode && ENDS_THE_RUN_CODES.has(errorCode)) return true
  if (isRepeatingAttestationError(error)) return true
  return errorChain(error).some(
    (e) =>
      (typeof e.code === 'string' && ENDS_THE_RUN_CODES.has(e.code)) ||
      (typeof e.name === 'string' && ENDS_THE_RUN_NAMES.has(e.name)),
  )
}

/**
 * `attemptOpen` is undefined while it is being read, and counts as open: Dismiss appears only once
 * the seed is known to have no transaction that could still land.
 */
export function attestationWayOn(input: {
  error: unknown
  errorCode?: string | null
  attemptOpen: boolean | undefined
}): AttestationWayOn {
  if (input.attemptOpen !== false) return { retry: true, dismiss: false }
  if (attestationErrorRepeats(input.error, input.errorCode)) return { retry: false, dismiss: true }
  return { retry: true, dismiss: true }
}

/** Whether a transaction for this seed may still land. A failed read counts as open. */
export async function seedHasOpenAttempt(seedLocalId: string): Promise<boolean> {
  try {
    return (await findOpenPublishAttempts([seedLocalId])).length > 0
  } catch {
    return true
  }
}

/**
 * Clears the way for a new Publish when the seed's open attempt has no run left to check it (0275).
 * Seed reads the attempt from the chain first: a landed transaction is recorded and a reverted one
 * closed. Only an attempt the chain can't settle is given up, as Seed's
 * `resolveAttestationAttempt({ resend: true })` does for a run that still exists; if its
 * transaction landed, the next Publish attests the same version again. False while a run in this
 * tab or another one owns the attempt: Publish would be refused again.
 */
export async function settleOrphanedAttempts(seedLocalId: string, publisher: string): Promise<boolean> {
  const settled = await PublishManager.settleAttestationAttempt(seedLocalId, publisher)
  if (settled.status === 'running') return false
  if (settled.status === 'unknown') {
    for (const attempt of await findOpenPublishAttempts([seedLocalId])) {
      await updatePublishAttempt(attempt.id, { status: 'abandoned' })
    }
  }
  return true
}
