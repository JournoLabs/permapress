import type { CanonicalHome } from '@permapress/imprint'
import type { ApprovalBatch, Candidate, RepublishRefusal } from '~/helpers/republishApi'
import { signatureUntil, switchWalletSentence } from '~/helpers/republishView'

/**
 * The approval confirm's steps (UX §5, calls 5 and 6): *Publishing {title}* when the home choice
 * differs from the title's, *Signing the list*, *Checking the link*, *Approving {n} posts*. The
 * server checks the link and approves in one answer, so `check` lasts until it comes back.
 */

export type SigningStep = 'idle' | 'title' | 'sign' | 'check' | 'approve' | 'done'

export type ListChange = { added: Candidate[]; removed: Candidate[]; count: number }

export type SigningState = {
  step: SigningStep
  batch: ApprovalBatch
  /** The signature over `signedMessage`; the server takes it for 30 minutes after `issuedAt`. */
  signature?: string
  /**
   * The message the signature is over. A newer read of the same list has a newer `Issued:`, so a
   * resend sends this, not `batch.message`.
   */
  signedMessage?: string
  issuedAt: string
  refusal?: RepublishRefusal
  changed?: ListChange
  /** A fact the confirm prints in place, such as a declined prompt. */
  note?: string
  created?: boolean
}

export type SigningAction =
  /** `resend` is `pressPlan`'s answer: the kept signature still counts. */
  | { type: 'pressed'; needsTitle: boolean; resend?: boolean }
  | { type: 'title-published' }
  | { type: 'signed'; signature: string; message: string; issuedAt: string }
  | { type: 'declined' }
  | { type: 'approved'; created: boolean }
  | { type: 'refused'; error: RepublishRefusal; candidates?: Candidate[] }
  | { type: 'batch'; batch: ApprovalBatch }
  | { type: 'failed'; message: string }

export const DECLINED = "You didn't sign. Nothing was approved."

export function initialSigning(batch: ApprovalBatch): SigningState {
  return { step: 'idle', batch, issuedAt: batch.issuedAt }
}

export function canResend(state: SigningState, now: Date): boolean {
  return !!state.signature && now.getTime() < signatureUntil(state.issuedAt).getTime()
}

export function needsTitlePublish(home: CanonicalHome, titleHome: CanonicalHome): boolean {
  return home !== titleHome
}

const SIGN_AGAIN = new Set(['link_gone', 'link_unchecked', 'signature_expired', 'bad_signature'])

export function signingVerb(state: SigningState, now: Date): string {
  const n = state.changed?.count ?? state.batch.count
  if (state.refusal) {
    if (canResend(state, now)) return 'Check and approve'
    if (state.changed) return `Sign ${n} posts`
    if (SIGN_AGAIN.has(state.refusal.code)) return 'Sign and approve'
  }
  return `Publish ${n} posts`
}

/** What a resend sends: the kept signature with the message it is over, or null with none kept. */
export function approvalBody(
  state: SigningState,
): { expectedCount: number; listHash: string; message: string; signature: string } | null {
  if (!state.signature || !state.signedMessage) return null
  return {
    expectedCount: state.batch.count,
    listHash: state.batch.listHash,
    message: state.signedMessage,
    signature: state.signature,
  }
}

export type PressPlan = { kind: 'switch'; sentence: string } | { kind: 'title' } | { kind: 'sign' } | { kind: 'resend' }

/**
 * What the press does first. A connected account other than the signed-in wallet is never asked
 * to sign: the confirm says which wallet to switch to.
 */
export function pressPlan(
  state: SigningState,
  ctx: { now: Date; needsTitle: boolean; connected: string | null | undefined; wallet: string | null },
): PressPlan {
  if (!ctx.wallet) return { kind: 'switch', sentence: 'Switch to the wallet you signed in with.' }
  if (!ctx.connected || ctx.connected.toLowerCase() !== ctx.wallet.toLowerCase()) {
    return { kind: 'switch', sentence: switchWalletSentence(ctx.wallet) }
  }
  if (ctx.needsTitle) return { kind: 'title' }
  return canResend(state, ctx.now) ? { kind: 'resend' } : { kind: 'sign' }
}

export type SessionRead = { kind: 'token'; token: string } | { kind: 'skip' } | { kind: 'ensure' }

/**
 * How a read nobody pressed for (the poll, the head's batch) gets its token. Once the Re-publish's
 * wallet is known it uses that wallet's token or skips: asking for a session would prompt whatever
 * account is connected now, and another account's token reads nothing of this Re-publish.
 */
export function backgroundSession(token: string | null, tokenWallet: string | null, wallet: string | null): SessionRead {
  if (!wallet) return token ? { kind: 'token', token } : { kind: 'ensure' }
  if (token && tokenWallet?.toLowerCase() === wallet.toLowerCase()) return { kind: 'token', token }
  return { kind: 'skip' }
}

/**
 * The title step (call 6): save the home on the Publication, wait until it is stored, then publish
 * the title. A Publish attests every unpublished edit on the title, so one with other edits is
 * refused before anything is saved: the author publishes those where they can see them.
 */
export async function runTitleStep(
  publicationName: string,
  deps: {
    /** Names of the title's properties with unpublished edits. */
    otherEdits: () => Promise<string[]>
    /** Stores the home; null once stored, else the refusal as a sentence. */
    save: () => Promise<string | null>
    publish: () => Promise<void>
  },
): Promise<void> {
  const edits = (await deps.otherEdits()).filter((name) => name !== 'canonicalHome')
  if (edits.length) {
    throw new Error(
      `${publicationName} has edits you haven’t published. Publish them from its page first, then publish these posts.`,
    )
  }
  const refused = await deps.save()
  if (refused) throw new Error(refused)
  await deps.publish()
}

const ids = (value: unknown): number[] =>
  Array.isArray(value) ? value.filter((v): v is number => typeof v === 'number') : []

export function nextAfterRefusal(state: SigningState, e: RepublishRefusal, candidates: Candidate[] = []): SigningState {
  const base = { ...state, refusal: e, note: undefined }
  switch (e.code) {
    case 'list_changed': {
      // The signature covers the old list: it's dropped, and the new list is signed fresh.
      const byId = new Map(candidates.map((c) => [c.id, c]))
      const pick = (list: number[]) => list.map((id) => byId.get(id)).filter((c): c is Candidate => !!c)
      return {
        ...base,
        step: 'sign',
        signature: undefined,
        signedMessage: undefined,
        changed: {
          added: pick(ids(e.extra.added)),
          removed: pick(ids(e.extra.removed)),
          count: typeof e.extra.count === 'number' ? e.extra.count : state.batch.count,
        },
      }
    }
    case 'link_gone':
    case 'link_unchecked':
      return { ...base, step: 'check' }
    case 'signature_expired':
    case 'bad_signature':
      return { ...base, step: 'sign', signature: undefined, signedMessage: undefined }
    case 'wrong_signer':
      return { ...base, step: 'idle', signature: undefined, signedMessage: undefined }
    default:
      return { ...base, step: 'idle' }
  }
}

export function signingReducer(state: SigningState, action: SigningAction): SigningState {
  switch (action.type) {
    case 'pressed':
      return {
        ...state,
        step: action.needsTitle ? 'title' : action.resend && state.signature ? 'check' : 'sign',
        refusal: undefined,
        note: undefined,
      }
    case 'title-published':
      return { ...state, step: 'sign' }
    case 'signed':
      return {
        ...state,
        step: 'check',
        signature: action.signature,
        signedMessage: action.message,
        issuedAt: action.issuedAt,
      }
    case 'declined':
      return { ...state, step: 'idle', note: DECLINED }
    case 'approved':
      return { ...state, step: 'done', refusal: undefined, note: undefined, created: action.created }
    case 'refused':
      return nextAfterRefusal(state, action.error, action.candidates)
    case 'batch': {
      // The kept signature stays with the message and time it is over.
      const keep = action.batch.listHash === state.batch.listHash && !!state.signature
      return {
        ...state,
        batch: action.batch,
        issuedAt: keep ? state.issuedAt : action.batch.issuedAt,
        signature: keep ? state.signature : undefined,
        signedMessage: keep ? state.signedMessage : undefined,
      }
    }
    case 'failed':
      return { ...state, step: 'idle', note: action.message }
  }
}
