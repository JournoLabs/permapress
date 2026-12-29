import type { Item } from '@seedprotocol/sdk'
import { waitForPublishActor } from '@seedprotocol/publish'
import type { ActorRef } from 'xstate'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { PUBLISH_REFUSAL_MESSAGES, startPublish } from '~/helpers/startPublish'
import { isPublishAwaitingRetry } from '~/components/PublishProcess/publishRunSteps'
import type { WalletSession } from '~/wallet'

type SeedUidRead = () => string | undefined | null | Promise<string | undefined | null>

/**
 * Publishes one record the feed map needs, as its edit page would, and waits for its uid. Throws a
 * sentence when it doesn't start, doesn't finish or its uid doesn't arrive; what to do next is the
 * caller's to say.
 */
export async function publishRecordAndWait(input: {
  item: Item<any>
  account: WalletSession
  name: string
  getSeedUid: SeedUidRead
}): Promise<{ seedUid: string }> {
  const { item, account, name, getSeedUid } = input
  const started = await startPublish(item, account, async () => account.address, { publishMode: 'patch' }).catch(
    (err) => {
      throw new Error(formatPublishFailureMessage(err))
    },
  )
  if (started.outcome === 'refused') throw new Error(started.detail ?? PUBLISH_REFUSAL_MESSAGES[started.refusal])
  return waitForPublishSeedUid({ publish: started.publish, seedLocalId: item.seedLocalId, name, getSeedUid })
}

/**
 * Seed stops its publishes on `beforeunload` and picks them up in the next page. The old page can
 * still write to a durable run's journal then, and a stop noted there as a failure would end a run
 * whose record goes on to publish. So a stop as the page leaves is held back; it is only said if the
 * page is still here later, because the person chose to stay.
 */
const STAYED_AFTER_MS = 30 * 1000
let leavingAt = Number.NEGATIVE_INFINITY
// Capturing, so this runs before Seed's own listener.
globalThis.window?.addEventListener('beforeunload', () => (leavingAt = Date.now()), { capture: true })

async function untilStayed(): Promise<void> {
  if (Date.now() - leavingAt < STAYED_AFTER_MS) await new Promise((resolve) => setTimeout(resolve, STAYED_AFTER_MS))
}

/** Seed writes the uid on success; the caller's read of it can take a moment to follow. */
const UID_AFTER_SUCCESS_MS = 30 * 1000

/**
 * Waits for a started publish to finish, then for `getSeedUid` to answer.
 * Seed's waitForPublishActor rejects on failure, on stop, and when attestation fails into a state
 * that waits for a retry, so none of those leaves the record showing Publishing.
 */
export async function waitForPublishSeedUid(input: {
  publish: ActorRef<any, any>
  seedLocalId: string
  name: string
  getSeedUid: SeedUidRead
}): Promise<{ seedUid: string }> {
  try {
    await waitForPublishActor(input.publish, input.seedLocalId)
  } catch {
    await untilStayed()
    throw new Error(publishEndedCopy(input.publish, input.name))
  }

  const started = Date.now()
  while (Date.now() - started < UID_AFTER_SUCCESS_MS) {
    const uid = (await input.getSeedUid())?.trim()
    if (uid) return { seedUid: uid }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`${input.name} published, but its uid hasn’t arrived yet.`)
}

function publishEndedCopy(publish: ActorRef<any, any>, name: string): string {
  const snapshot = publish.getSnapshot() as
    | { value?: unknown; status?: string; context?: { error?: unknown } }
    | undefined
  const value = typeof snapshot?.value === 'string' ? snapshot.value : undefined
  const cause = snapshot?.context?.error
  const because = cause != null ? `: ${formatPublishFailureMessage(cause).replace(/[.!?]?$/, '.')}` : '.'
  if (value === 'retractionFailureRecoverable') {
    return `${name} published, but clearing its removed fields failed${because}`
  }
  if (value === 'attestationOutcomeUnknown') {
    return `${name} uploaded, but we can’t tell yet whether it was published. Retry checks again.`
  }
  if (isPublishAwaitingRetry(value)) {
    return `${name} uploaded, but its attestation failed${because}`
  }
  if (value === 'failure') {
    return `${name} did not publish${because}`
  }
  return `Publishing ${name} was stopped before it finished.`
}
