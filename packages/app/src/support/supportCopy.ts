/**
 * The words support mode uses (0219, 0224). Staff read these, not the owner, so they say what
 * the owner allows and where the limit comes from.
 */
import { shortenHex } from '@permapress/imprint'

/** Above the page, while acting for the owner. */
export function supportLine(ownerAddress: string): string {
  return `Editing for ${shortenHex(ownerAddress)}. Changes are recorded.`
}

/** Under the support line on a feed that is on (0224). */
export const SUPPORT_RUNNING_FEED_LINE =
  'This feed is on. Support can’t change it while it runs: saving would turn it off, and items that arrive meanwhile wouldn’t be published. Ask the owner to pause it. Turn it off only to stop it doing harm.'

/** Where the page would offer to create a publication or an identity. */
export const OWNER_CREATES_RECORDS = 'The owner creates publications and identities.'

/** On /auto-publish/new when the owner withheld Create Auto-publish. */
export const SUPPORT_CREATE_WITHHELD =
  'The owner hasn’t let support create Auto-publish. Only the owner can change that, in Settings.'

/** Where Turn on would be, when the owner's key isn't active. Turn on is drawn only with it. */
export const SUPPORT_GRANT_INACTIVE =
  'The owner’s publish automation isn’t connected, so only the owner can turn this on.'

/** When the owner's Premium isn't active: every write needs it. */
export const SUPPORT_NEEDS_PREMIUM =
  'The owner’s Premium isn’t active. Support can’t change this until it is.'

/**
 * Why support can't act any more. The page goes read-only and keeps the unsaved edit on
 * screen (0219): `access_off` when the owner turned support access off, `ended` when the
 * token expired or the staff user lost staff.
 */
export type SupportRefusal = 'access_off' | 'ended'

/** A refusal code the API sends support (views._support_refused, _actor_from_request). */
export function supportRefusalFor(err: unknown): SupportRefusal | null {
  const message = err instanceof Error ? err.message : String(err)
  if (message === 'support_access_off') return 'access_off'
  if (/^(Invalid token|Unauthorized)$/.test(message)) return 'ended'
  return null
}

/** The page is read-only from here; the unsaved edit stays on screen (0219). */
export function supportRefusalLine(refusal: SupportRefusal): string {
  return refusal === 'access_off'
    ? 'The owner turned off support access. This page is read-only now; anything unsaved is still on screen.'
    : 'This support session has ended. Open it again from the admin; anything unsaved is still on screen.'
}

/** What a refusal code from the API means, for the page's error line. */
export function supportErrorSentence(code: string): string | null {
  switch (code) {
    case 'support_feed_is_on':
      return 'This feed is on. Support can’t change it while it runs.'
    case 'support_create_off':
      return SUPPORT_CREATE_WITHHELD
    case 'support_turn_on_off':
      return 'The owner hasn’t let support turn Auto-publish on.'
    case 'support_publish_off':
      return 'The owner hasn’t let support publish for them.'
    case 'grant_inactive':
      return SUPPORT_GRANT_INACTIVE
    default:
      return null
  }
}
