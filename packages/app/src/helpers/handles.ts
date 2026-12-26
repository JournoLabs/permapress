import type { PremiumReading } from '~/billing/premiumReading'
import type { HandleCheck, HandleRow, HandleSchema, HandlesList } from '~/helpers/handlesApi'

/**
 * What the Handles tab, the sheet and the page heads decide (0281–0285), apart from React. The
 * API has the last word on every rule; these give the sentence under the field as it is typed.
 */

/** The account's Premium standing, for the included claim: `none` never subscribed, `ended` lapsed. */
export type HandlesStanding = 'premium' | 'ended' | 'none'

/** The list's `included` is the server's word on Premium; billing tells ended from never. */
export function handlesStanding(list: Pick<HandlesList, 'included'>, premium: PremiumReading): HandlesStanding {
  if (list.included > 0) return 'premium'
  return premium === 'lapsed' ? 'ended' : 'none'
}

/** Handles not retired. A retired one still opens its page for a year but is no longer listed (0284). */
export function liveHandles(list: Pick<HandlesList, 'handles'>): HandleRow[] {
  return list.handles.filter((h) => !h.retiredAt)
}

/** *0 of 1 included with Premium* (0303). Only while Premium is active. */
export function allowanceLine(list: Pick<HandlesList, 'included' | 'used'>): string {
  return `${Math.min(list.used, list.included)} of ${list.included} included with Premium`
}

/** Whether the next claim is covered by Premium. Past it, a claim is bought. */
export function hasIncludedLeft(list: Pick<HandlesList, 'included' | 'used'>): boolean {
  return list.used < list.included
}

/**
 * The one-time price of a handle, as 0303 prints it. Stripe charges `STRIPE_HANDLE_PRICE_ID`;
 * this text must change with it.
 */
export const HANDLE_PRICE = '$10'

/** How many times a handle can open a different page in any 365 days (0303). */
export const CHANGES_PER_YEAR = 3

/** What the next claim would be: Premium's included one, one bought in Checkout, or none to be had. */
export type NextClaim = 'included' | 'buy' | 'none'

export function nextClaim(
  standing: HandlesStanding,
  list: Pick<HandlesList, 'included' | 'used' | 'purchaseAvailable'>,
): NextClaim {
  if (standing === 'premium' && hasIncludedLeft(list)) return 'included'
  return list.purchaseAvailable ? 'buy' : 'none'
}

/** *2 of 3 changes left this year.*, above the sheet's Point here (0303). */
export function changesLine(row: Pick<HandleRow, 'changesLeft'>): string {
  return `${row.changesLeft} of ${CHANGES_PER_YEAR} changes left this year.`
}

/** In place of Point here when a handle has no changes left (0303). */
export function nextChangeSentence(nextChangeOn: string | null, locale?: string): string {
  const date = nextChangeOn ? opensUntilDate(nextChangeOn, locale) : null
  return date ? `This handle can open a different page again on ${date}.` : 'This handle can’t open a different page yet.'
}

/** The day a retired handle stops opening its page, for the retire toast (0284). */
export function opensUntilDate(opensUntil: string | null, locale?: string): string | null {
  if (!opensUntil) return null
  return new Date(opensUntil).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Lowercased as it is typed (0283). Nothing else is changed: anything else gets a sentence. */
export function handleInput(raw: string): string {
  return raw.toLowerCase()
}

// The API's sentences (permapress_api/handles/rules.py), so the field answers before the request.
export const HANDLE_REASONS = {
  notAllowed: 'Letters, numbers and hyphens only.',
  tooShort: 'At least 3 characters.',
  tooLong: 'At most 30 characters.',
  edgeHyphen: 'Can’t start or end with a hyphen.',
  doubleHyphen: 'One hyphen at a time.',
  truncTail: 'Can’t end in a hyphen and 8 letters or numbers. Other addresses on PermaPress end that way.',
  yours: 'You already have this handle.',
  retired: 'You retired this handle. Retired handles can’t be claimed again.',
  taken: 'Taken.',
} as const

/** The shape rules of 0283, in the API's order. Null when the shape is fine. */
export function shapeReason(handle: string): string | null {
  if (!/^[a-z0-9-]*$/.test(handle)) return HANDLE_REASONS.notAllowed
  if (handle.length < 3) return HANDLE_REASONS.tooShort
  if (handle.length > 30) return HANDLE_REASONS.tooLong
  if (handle.startsWith('-') || handle.endsWith('-')) return HANDLE_REASONS.edgeHyphen
  if (handle.includes('--')) return HANDLE_REASONS.doubleHyphen
  if (/-[0-9a-f]{8}$/.test(handle)) return HANDLE_REASONS.truncTail
  return null
}

/**
 * What the field says under the handle (0283). `idle` says nothing; `checking` waits on the API;
 * `reserved` offers support; the rest are a sentence, or *Available.* in ink.
 */
export type Verdict =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'available' }
  | { kind: 'reserved'; text: string }
  | { kind: 'refused'; text: string }

export function verdictFor(
  handle: string,
  check: HandleCheck | null,
  own: Pick<HandlesList, 'handles'> | null,
): Verdict {
  if (!handle) return { kind: 'idle' }
  const shape = shapeReason(handle)
  if (shape) return { kind: 'refused', text: shape }
  const mine = own?.handles.find((h) => h.handle === handle)
  if (mine) return { kind: 'refused', text: mine.retiredAt ? HANDLE_REASONS.retired : HANDLE_REASONS.yours }
  if (!check || check.handle !== handle) return { kind: 'checking' }
  if (check.answer === 'available') return { kind: 'available' }
  if (check.answer === 'reserved') return { kind: 'reserved', text: check.reason ?? 'This handle isn’t available.' }
  if (check.answer === 'taken') return { kind: 'refused', text: HANDLE_REASONS.taken }
  return { kind: 'refused', text: check.reason ?? HANDLE_REASONS.notAllowed }
}

/** How rows, toasts and the sheet name a page: a person's name names two pages (0285). */
export function pageLabel(schema: HandleSchema, name: string): string {
  if (schema === 'publication') return name
  return schema === 'portfolio' ? `${name}’s portfolio` : `${name}’s identity page`
}

export const SCHEMA_KIND: Record<HandleSchema, string> = {
  identity: 'Identity',
  publication: 'Publication',
  portfolio: 'Portfolio',
}

export const SCHEMA_MODEL = {
  identity: 'Identity',
  publication: 'Publication',
  portfolio: 'Portfolio',
} as const satisfies Record<HandleSchema, string>

/**
 * Whether the page a handle opens is on the host, as far as this device knows. `gone` only when it
 * knows the page was unpublished; `unknown` when it doesn't have the page, or couldn't read it.
 */
export type HandlePageState = 'live' | 'gone' | 'unknown'

/** From when the page was unpublished: null for a page that wasn't, undefined when nobody knows. */
export function handlePageState(unpublishedAt: number | null | undefined): HandlePageState {
  if (unpublishedAt === undefined) return 'unknown'
  return unpublishedAt === null ? 'live' : 'gone'
}

/** For a page this device doesn't have. It says nothing of the host, which may well have it. */
export const PAGE_NOT_HERE = 'This device doesn’t have its page'

export const sameUid = (a: string | undefined | null, b: string | undefined | null): boolean =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase()

const CLAIM_VERBS: Record<NextClaim, string> = {
  included: 'Claim',
  buy: `Claim for ${HANDLE_PRICE}`,
  none: 'Claim',
}
const CLAIM_FOOTERS: Record<NextClaim, string> = {
  included: 'Included with your Premium.',
  buy: 'Opens Stripe Checkout. You pay once and the handle is yours for good. We don’t hold it while you pay: if someone claims it first, you’re refunded and choose another.',
  none: 'Handles can’t be bought here just now.',
}

export type HandleSheetState = {
  verb: string
  /** What the verb does, under it. */
  footer: string
  /** The verb can be pressed. */
  ready: boolean
  /** The handle can't open a different page yet, so its page is fixed text (0303). */
  outOfChanges: boolean
  /** Pointing spends one of the year's changes. */
  spendsChange: boolean
  /** The API would take the act back. It won't point a handle at a page that is gone. */
  canUndo: boolean
}

/** What the claim and point sheet offers (0285, 0303). */
export function handleSheetState(
  input: {
    /** The page picked, counted only while it's on the host. */
    chosenUid: string | null
    /** Signed in, with nothing in flight. */
    canSend: boolean
  } & (
    | { mode: 'claim'; claim: NextClaim; handleAvailable: boolean }
    | {
        mode: 'point'
        row: Pick<HandleRow, 'seedUid' | 'changesLeft'>
        /** Null until this device has answered. */
        page: HandlePageState | null
      }
  ),
): HandleSheetState {
  const canPress = input.canSend && !!input.chosenUid
  if (input.mode === 'claim') {
    return {
      verb: CLAIM_VERBS[input.claim],
      footer: CLAIM_FOOTERS[input.claim],
      ready: canPress && input.handleAvailable && input.claim !== 'none',
      outOfChanges: false,
      spendsChange: false,
      canUndo: input.claim === 'included',
    }
  }
  // Moving away from a page that left the host is free; otherwise three changes a year (0303).
  const gone = input.page === 'gone'
  const outOfChanges = input.row.changesLeft === 0 && !gone
  return {
    verb: 'Point here',
    footer: 'Readers see the change within a minute. Both addresses keep working.',
    ready: canPress && !outOfChanges && !sameUid(input.chosenUid, input.row.seedUid),
    outOfChanges,
    spendsChange: !gone && !outOfChanges,
    canUndo: !gone,
  }
}
