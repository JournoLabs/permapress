import type { Item } from '@seedprotocol/sdk'
import {
  isManagedAccountPublishError,
  type CreatePublishOptions,
} from '@seedprotocol/publish'
import type { ActorRef } from 'xstate'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import type { WalletSession } from '~/wallet'
import { publishFromSeedAccount } from '~/wallet/seedAccount'

/** Why a Publish didn't start. */
export type PublishRefusal =
  | 'no_address'
  | 'in_progress'
  | 'managed_not_ready'
  | 'nothing_to_publish'
  | 'attempt_open'
  | 'stopped'

export const PUBLISH_REFUSAL_MESSAGES: Record<PublishRefusal, string> = {
  // The edit pages open sign-in instead (0195); this shows only if the account went away mid-click.
  no_address: 'Sign in to publish.',
  in_progress: 'Publish already in progress.',
  managed_not_ready:
    'Connect your wallet and try again. Modular publishing requires an active wallet session.',
  // The pages hide Publish when nothing changed; this answers a click that raced the diff.
  nothing_to_publish: 'Nothing has changed since this was last published.',
  // Seed refuses it before any upload (0.8.3).
  attempt_open:
    'An earlier publish of this may still be landing, so this one didn’t start. Wait for it to finish, or open it in Activity and click Retry.',
  // A sign-out or an account change stops every publish, one still looking up its wallet included.
  stopped: 'This publish was stopped before it started. Publish again when you’re ready.',
}

export type StartPublishResult =
  | { outcome: 'started'; publish: ActorRef<any, any> }
  | {
      outcome: 'refused'
      refusal: PublishRefusal
      /** The author line for Seed's error, when it gave one. */
      detail?: string
      error?: unknown
    }

/**
 * Starts a publish (Seed's modular executor path, 0228) and names why one didn't start. Every
 * publish the app starts comes through here; the App-Name tag is set once in `initPublish`. The
 * session isn't read yet: every session is a Seed account, whose wallet Seed finds itself.
 */
export async function startPublish(
  item: Item<any>,
  _session: WalletSession | null | undefined,
  getAddressForPublish: () => Promise<string | null>,
  options?: CreatePublishOptions,
): Promise<StartPublishResult> {
  const result = await publishFromSeedAccount(item, getAddressForPublish, options)
  switch (result.outcome) {
    case 'started':
      return { outcome: 'started', publish: result.publish }
    case 'no_address':
      return { outcome: 'refused', refusal: 'no_address' }
    case 'managed_not_ready':
      return {
        outcome: 'refused',
        refusal: 'managed_not_ready',
        detail: isManagedAccountPublishError(result.error)
          ? formatPublishFailureMessage(result.error)
          : undefined,
        error: result.error,
      }
    // Seed checks for an open attestation attempt before uploading (0.8.3).
    case 'attempt_open':
      return { outcome: 'refused', refusal: 'attempt_open' }
    // Only without the modular executor, which the app always sets (0228).
    case 'needs_deploy':
      return { outcome: 'refused', refusal: 'managed_not_ready' }
    // Another tab holds the seed's publish parked after a failed attestation (Seed 0.8.4); Retry
    // is in that tab. Same refusal as a publish running there.
    case 'parked_in_other_tab':
      return { outcome: 'refused', refusal: 'in_progress' }
    // Stopped while Seed was still looking up the wallet (0.8.7); nothing is running.
    case 'stopped':
      return { outcome: 'refused', refusal: 'stopped' }
    // `already_publishing` (Seed SDK after 0.7.4): this tab or another holds the seed's publish.
    default:
      return { outcome: 'refused', refusal: 'in_progress' }
  }
}
