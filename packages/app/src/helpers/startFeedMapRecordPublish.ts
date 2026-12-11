import type { Item } from '@seedprotocol/sdk'
import { waitForPublishActor, type CreatePublishOptions } from '@seedprotocol/publish'
import type { Account } from 'thirdweb/wallets'
import type { ActorRef } from 'xstate'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { PUBLISH_REFUSAL_MESSAGES, startPublish } from '~/helpers/startPublish'
import { isPublishAwaitingRetry } from '~/components/PublishProcess/publishRunSteps'

type StartFeedMapRecordPublishResult =
  | { outcome: 'started'; publish: ActorRef<any, any> }
  | { outcome: 'error'; message: string }

/** The edit pages' start (startPublish), with its refusal as one sentence. */
export async function startFeedMapRecordPublish(input: {
  item: Item<any>
  activeAccount: Account | null | undefined
  getAddressForPublish: () => Promise<string | null>
  createOptions?: CreatePublishOptions
}): Promise<StartFeedMapRecordPublishResult> {
  try {
    const result = await startPublish(input.item, input.activeAccount, input.getAddressForPublish, {
      publishMode: 'patch',
      ...input.createOptions,
    })
    if (result.outcome === 'started') return result
    return { outcome: 'error', message: result.detail ?? PUBLISH_REFUSAL_MESSAGES[result.refusal] }
  } catch (err) {
    return {
      outcome: 'error',
      message: formatPublishFailureMessage(err),
    }
  }
}

/** Seed writes the uid on success; the page's live rows can take a moment to show it. */
const UID_AFTER_SUCCESS_MS = 30 * 1000

/**
 * Waits for a started publish to finish, then for the page's rows to show the record's uid.
 * Seed's waitForPublishActor rejects on failure, on stop, and when attestation fails into a state
 * that waits for a retry, so none of those leaves the record showing Publishing.
 */
export async function waitForPublishSeedUid(input: {
  publish: ActorRef<any, any>
  seedLocalId: string
  name: string
  getSeedUid: () => string | undefined | null | Promise<string | undefined | null>
}): Promise<{ seedUid: string }> {
  try {
    await waitForPublishActor(input.publish, input.seedLocalId)
  } catch {
    throw new Error(publishEndedCopy(input.publish, input.name))
  }

  const started = Date.now()
  while (Date.now() - started < UID_AFTER_SUCCESS_MS) {
    const uid = (await input.getSeedUid())?.trim()
    if (uid) return { seedUid: uid }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(
    `${input.name} published, but this page hasn't received its uid. Reload the page and save again.`,
  )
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
