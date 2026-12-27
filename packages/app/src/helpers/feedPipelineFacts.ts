import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import { heldAuthorFact } from '~/helpers/unassignedAuthor'

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/**
 * The status line while on (0151). Says how often the feed is checked and when it
 * last was, so a new item that isn't in Runs yet reads as "not checked yet", not lost.
 * Only scheduled and observed values (principle 3).
 */
export function pipelineOnFact(input: {
  connectedAt: string | null
  lastPolledAt: string | null
  pollIntervalMinutes?: number | null
}): string {
  const on = input.connectedAt
    ? `On since ${new Date(input.connectedAt).toLocaleString()}.`
    : 'On.'
  const every = input.pollIntervalMinutes
    ? `Checks the feed every ${input.pollIntervalMinutes === 1 ? 'minute' : `${input.pollIntervalMinutes} minutes`}`
    : ''
  const last = input.lastPolledAt ? `last checked at ${clockTime(input.lastPolledAt)}` : 'not checked yet'
  const checks = every ? `${every}; ${last}.` : `${last[0].toUpperCase()}${last.slice(1)}.`
  return `${on} ${checks} A new item appears in Runs after the next check.`
}

/** The status line after Pause. Off means missed (0149), so say so here. */
export const PAUSED_FACT =
  'Paused. Items that appear in the feed while paused will not be published. Publish automation stays connected.'

/** Turned off by billing when the owner's subscription ended (0222). Turn on clears it. */
export function isPremiumEnded(input: { offReason?: string | null }): boolean {
  return input.offReason === 'premium_ended'
}

/** Turned off when PermaPress stopped using the owner's key (0313). Turn on clears it. */
export function isKeyExposed(input: { offReason?: string | null }): boolean {
  return input.offReason === 'key_exposed'
}

/** The off line of a feed 0313 turned off, in the list and on its page, and nothing else. */
export const KEY_EXPOSED_FACT = 'Off: PermaPress stopped using your old key.'

/** The status line of a feed 0222 turned off. Says why until Turn on clears the reason. */
export function premiumEndedFact(turnedOffAt: string | null | undefined): string {
  const on = turnedOffAt ? ` · turned off on ${new Date(turnedOffAt).toLocaleDateString()}` : ''
  return `Off${on}: Premium ended. Items that arrive while off are not published.`
}

/**
 * The status line of a feed that is on while Premium isn't active: a payment Stripe is
 * retrying (`past_due`). The server skips it without turning it off, and catches up when
 * Premium is back (0222), so it must not say when it checks.
 */
export const NOT_CHECKED_FACT =
  'On, but not checked while Premium isn’t active. Once it is, items still in the feed are published.'

/**
 * On a feed that was on before the rule, until its site links back or its date passes (0345). After
 * the date its held items say why.
 */
export function linkNeededFact(
  pipeline: Pick<FeedPipelineResponse, 'enabled' | 'link'> | null,
  now: Date = new Date(),
): string | null {
  const link = pipeline?.link
  if (!pipeline?.enabled || !link || link.passed || !link.requiredFrom) return null
  const by = new Date(link.requiredFrom)
  if (by <= now) return null
  return `Link ${link.site} to your PermaPress page by ${by.toLocaleDateString()}. After that, new items are held.`
}

/** On the owner's page when support has changed this feed (0219). */
export function supportChangedFact(supportChangedAt: string | null | undefined): string | null {
  if (!supportChangedAt) return null
  return `Changed by PermaPress support · ${new Date(supportChangedAt).toLocaleDateString()}`
}

/**
 * Disconnect stopped because the wallet didn't revoke the key and its PublishAuthorization.
 * Nothing changed on the server either, so the feed still publishes.
 */
export function disconnectFailedFact(why: string): string {
  return `Couldn’t remove PermaPress’s key from your account: ${why.replace(/[.!?]?$/, '.')} Publish automation is still connected.`
}

export function deletingToast(title: string): string {
  return `Deleting auto-publish for ${title}…`
}

/** What stopped and what stayed (0158). What stopped is said only if it was on. */
export function deletedToast({ wasOn }: { wasOn: boolean }): string {
  return `Deleted. ${wasOn ? 'It no longer checks the feed. ' : ''}Posts it already published stay published.`
}

/**
 * The server's 409, in its own sentence: a post is publishing, or a Re-publish is unfinished
 * (0341). The list doesn't load runs, so it learns when the window closes (0158).
 */
export function deleteRefusedFact(title: string, reason: string): string {
  return deleteFailedFact(title, reason.replace(/^A /, 'a '))
}

export function deleteFailedFact(title: string, why: string): string {
  return `Couldn’t delete ${title}: ${why.replace(/[.!?]?$/, '.')} Nothing changed.`
}

export const DELETE_BUSY_FACT = 'A post is publishing. You can delete this once it finishes.'
/** The server refuses the delete until a Re-publish on it is done, cancelled or failed (0341). */
export const DELETE_REPUBLISH_FACT = 'A Re-publish is using this Auto-publish. Cancel it on the Re-publish tab first.'

export const AUTOMATION_STILL_CONNECTED_FACT =
  'Publish automation is still connected for this account. It can’t publish anything without a mapped feed.'

/** The Auto-publish list's meta for a feed 0222 turned off. */
export const PREMIUM_ENDED_LIST_FACT = 'Off · Premium ended'

/**
 * The status line while off. A feed 0222 or 0313 turned off keeps saying why after a Save; the plain
 * *Saved · paused.* note would contradict it, so only a note that adds something follows.
 */
export function offStatusLine(input: {
  pipeline: { offReason?: string | null; turnedOffAt?: string | null } | null
  statusNote: string | null
}): string {
  const { pipeline } = input
  const fact = !pipeline
    ? null
    : isKeyExposed(pipeline)
      ? KEY_EXPOSED_FACT
      : isPremiumEnded(pipeline)
        ? premiumEndedFact(pipeline.turnedOffAt)
        : null
  if (fact) {
    const note = input.statusNote?.replace(/ · Saved · paused\.$/, '.')
    return note && note !== 'Saved · paused.' ? `${fact} ${note}` : fact
  }
  return input.statusNote ?? 'Saved · paused.'
}

/**
 * The last check's error (0142). A failed check stamps `lastPolledAt`, so that is when
 * the feed couldn't be read.
 */
export function lastErrorFact(input: {
  lastError: string
  lastPolledAt: string | null
}): string {
  const at = input.lastPolledAt ? ` at ${clockTime(input.lastPolledAt)}` : ''
  return `Couldn’t read the feed${at}: ${input.lastError}`
}

/**
 * The saved pipeline's status line (0142, 0184, 0222), one rule wherever it is printed. On: when
 * it checks (or that it isn't checked without Premium), the held items, then the note. Off:
 * offStatusLine. Then the last check's error, unless a note or the server turning it off is the news.
 */
export function pipelineStatusLine(input: {
  pipeline: FeedPipelineResponse | null
  statusNote: string | null
  needsPremium: boolean
}): string {
  const { pipeline, statusNote, needsPremium } = input
  const line = pipeline?.enabled
    ? `${needsPremium ? NOT_CHECKED_FACT : pipelineOnFact(pipeline)}${heldAuthorFact(pipeline.heldAuthorCount)}${statusNote ? ` ${statusNote}` : ''}`
    : offStatusLine({ pipeline, statusNote })
  if (statusNote || needsPremium || !pipeline?.lastError || isPremiumEnded(pipeline) || isKeyExposed(pipeline)) {
    return line
  }
  return `${line} ${lastErrorFact({ lastError: pipeline.lastError, lastPolledAt: pipeline.lastPolledAt })}`
}

/** Page title (0142): what it publishes from. The host until a sample names the channel. */
export function feedMapTitle(input: { channelTitle: string | null; feedUrl: string }): string {
  if (input.channelTitle?.trim()) return `From ${input.channelTitle.trim()}`
  try {
    const host = new URL(input.feedUrl.trim()).hostname.replace(/^www\./, '')
    if (host) return `From ${host}`
  } catch {
    /* no feed yet */
  }
  return 'From a feed'
}

/** Page description (0142): what turning it on does, and that nothing happens until then. */
export function feedMapDescription(input: {
  publicationName: string
  whenActive: boolean
  enabled: boolean
}): string {
  const items = input.whenActive ? 'New items that pass When' : 'New items'
  const into = input.publicationName.trim()
    ? ` become posts in ${input.publicationName.trim()}.`
    : ' become posts in the publication you choose.'
  return input.enabled
    ? `${items}${into}`
    : `${items}${into} Nothing publishes until you turn it on.`
}
