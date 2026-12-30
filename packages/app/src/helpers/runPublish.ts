import type { Item } from '@seedprotocol/sdk'
import type { ActorRef } from 'xstate'
import { waitForPublishActor, type PublishMode } from '@seedprotocol/publish'
import { allowanceLine, formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import { startPublish, type PublishRefusal } from '~/helpers/startPublish'
import { formatPublishErrorForLog, logPublishDebug } from '~/helpers/publishDebugLog'
import { perfMark, perfSpan, perfTime } from '~/helpers/perfProfile'
import type { WalletSession } from '~/wallet'

export type PatchGuard = {
  /** Seed is onchain (SDK state and/or valid EAS seed UID). */
  hasPublishedAnchor: boolean
  /** The item's own changes, when the Publish also sends `publishFirst` items. 0 skips the item's run. */
  ownPendingCount?: number
}

export type RunPublishParams = {
  item: Item<any>
  publishMode: PublishMode
  upload?: { confirmUpload?: boolean }
  session: WalletSession | null | undefined
  getAddressForPublish: () => Promise<string | null>
  patchGuard?: PatchGuard
  /** Brings derived values up to date before anything is read for upload (a Post's archive, 0174). */
  beforePublish?: (item: Item<any>) => Promise<void>
  /**
   * Published related items with edits, each published (as a patch) and waited for before the item.
   * The SDK's Publish carries related drafts only (0205, seed-publish-dirty-graph.md).
   */
  publishFirst?: Item<any>[]
}

export type RunPublishResult =
  | { outcome: 'started'; publish: ActorRef<any, any> }
  /** Only the `publishFirst` items had changes; they are published and the item itself was skipped. */
  | { outcome: 'publishedFirstOnly' }
  | { outcome: 'refused'; refusal: PublishRefusal; detail?: string }
  | { outcome: 'failed'; detail: string }

export const UNSETTLED_FIRST =
  'An edited section or clip has an earlier publish that hasn’t settled, so this wasn’t published. Open it in Activity and click Retry, then Publish this again.'

export const FIRST_RETRACTION_FAILED =
  'An edited section or clip was published but couldn’t remove some old values. Open it in Activity and click Retry, then Publish this again.'

/** `done` counts the `publishFirst` runs that published before the one that didn't. */
export const publishFirstFailed = (done: number) =>
  `Couldn’t publish ${done === 0 ? 'the edited sections and clips' : 'every edited section and clip'} first, so this wasn’t published. Try Publish again.`

export const FIRST_IN_PROGRESS =
  'An edited section or clip is already publishing, so this wasn’t published. Try Publish again once it finishes.'

export const FIRST_STOPPED =
  'Publishing an edited section or clip was stopped before it started, so this wasn’t published. Publish again when you’re ready.'

/** The run stopped on an attestation Seed can't confirm, or on another run's open attempt. */
function isUnsettledAttestation(actor: ActorRef<any, any>): boolean {
  const snapshot = actor.getSnapshot() as { value?: unknown; context?: { error?: unknown } } | undefined
  if (snapshot?.value === 'attestationOutcomeUnknown') return true
  const code = (snapshot?.context?.error as { code?: unknown } | undefined)?.code
  return code === 'ATTESTATION_ATTEMPT_OPEN' || code === 'ATTESTATION_OUTCOME_UNKNOWN'
}

type FirstDeps = {
  session: WalletSession | null | undefined
  getAddressForPublish: () => Promise<string | null>
  options: { publishMode: 'patch'; confirmUpload?: boolean }
}

/**
 * Publishes each item as its own run and waits for it, in order. Returns the sentence to show when
 * one doesn't publish; nothing after it starts. A failed run stays parked for Retry: since Seed
 * 0.8.3 the next Publish of it replaces the parked run and reuses its uploads, so it isn't stopped.
 */
async function publishItemsFirst(items: Item<any>[], deps: FirstDeps): Promise<string | null> {
  const { session, getAddressForPublish, options } = deps
  for (const [done, child] of items.entries()) {
    const endChild = perfSpan(`publish.first(${child.modelName ?? '?'})`, { seedLocalId: child.seedLocalId })
    let actor: ActorRef<any, any> | undefined
    try {
      const result = await perfTime(`publish.first.start(${child.modelName ?? '?'})`, () =>
        startPublish(child, session, getAddressForPublish, options),
      )
      logPublishDebug('publish_first', {
        seedLocalId: child.seedLocalId,
        outcome: result.outcome === 'started' ? 'started' : result.refusal,
      })
      if (result.outcome === 'refused') {
        if (result.refusal === 'managed_not_ready') return result.detail ?? publishFirstFailed(done)
        // `in_progress`: this tab or another holds the child's publish.
        if (result.refusal === 'in_progress') return FIRST_IN_PROGRESS
        if (result.refusal === 'attempt_open') return UNSETTLED_FIRST
        if (result.refusal === 'stopped') return FIRST_STOPPED
        return publishFirstFailed(done)
      }
      actor = result.publish
      perfMark(`publish.first.running(${child.modelName ?? '?'})`)
      const running = actor
      await perfTime(`publish.first.wait(${child.modelName ?? '?'})`, () => waitForPublishActor(running, child.seedLocalId))
    } catch (e) {
      endChild({ error: true })
      logPublishDebug('publish_first', { seedLocalId: child.seedLocalId, error: formatPublishErrorForLog(e) }, 'error')
      // Publishing again can't help until the earlier attestation settles, so don't say to.
      if (actor && isUnsettledAttestation(actor)) return UNSETTLED_FIRST
      // Its attestations landed; only Retry can send the revocation of removed fields.
      if ((actor?.getSnapshot() as { value?: unknown } | undefined)?.value === 'retractionFailureRecoverable') {
        return FIRST_RETRACTION_FAILED
      }
      // Nor does trying again help when the allowance stopped it.
      return allowanceLine(e) ?? publishFirstFailed(done)
    } finally {
      endChild()
    }
  }
  return null
}

/**
 * Everything after the click guards: address, `beforePublish`, each `publishFirst` item, then the
 * item itself. A graph too large for one transaction is Seed's to split, inside the item's run
 * (0309).
 */
export async function runPublish({
  item,
  publishMode,
  upload,
  session,
  getAddressForPublish,
  patchGuard,
  beforePublish,
  publishFirst,
}: RunPublishParams): Promise<RunPublishResult> {
  const address = await perfTime('publish.getAddress', getAddressForPublish)
  if (!address) {
    logPublishDebug(
      'no_address',
      {
        uiWalletAddress: null,
        activeAccountAddress: session?.address ?? null,
        hint: 'The wallet session has no address; Connect button may still show connected if modular session is stale.',
      },
      'warn',
    )
    return { outcome: 'refused', refusal: 'no_address' }
  }

  try {
    if (beforePublish) await perfTime('publish.beforePublish', () => beforePublish(item))
  } catch (e) {
    logPublishDebug('before_publish_error', { error: formatPublishErrorForLog(e) }, 'error')
    return { outcome: 'failed', detail: formatPublishFailureMessage(e) }
  }

  if (publishFirst?.length) {
    const failed = await perfTime(
      'publish.publishFirst',
      () =>
        publishItemsFirst(publishFirst, {
          session,
          getAddressForPublish,
          options: { publishMode: 'patch', ...upload },
        }),
      { count: publishFirst.length },
    )
    if (failed) return { outcome: 'failed', detail: failed }
    if (publishMode === 'patch' && patchGuard?.hasPublishedAnchor && patchGuard.ownPendingCount === 0) {
      return { outcome: 'publishedFirstOnly' }
    }
  }

  const result = await perfTime('publish.start', () =>
    startPublish(item, session, getAddressForPublish, { publishMode, ...upload }),
  )
  if (result.outcome === 'started') return { outcome: 'started', publish: result.publish }

  logPublishDebug(
    'outcome',
    {
      publishError: result.refusal,
      publishErrorDetail: result.detail ?? null,
      sdkError: result.error != null ? formatPublishErrorForLog(result.error) : null,
    },
    'warn',
  )
  return { outcome: 'refused', refusal: result.refusal, detail: result.detail }
}
