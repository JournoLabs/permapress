import type { CanonicalHome } from '@permapress/imprint'
import { RepublishRefusal, type ApprovalBatch, type Candidate } from '~/helpers/republishApi'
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
  /** The kept signature ran out before it was sent. */
  | { type: 'sign-again' }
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

/** `fresh`: the batch shown can't be signed as it is, so it is read again first. */
export type PressPlan =
  | { kind: 'switch'; sentence: string }
  | { kind: 'title'; fresh: boolean }
  | { kind: 'sign'; fresh: boolean }
  | { kind: 'resend' }

/**
 * What the press does first. A connected account other than the signed-in wallet is never asked
 * to sign: the confirm says which wallet to switch to. Decided before `pressed`, which clears the
 * refusal it reads.
 */
export function pressPlan(
  state: SigningState,
  ctx: { now: Date; needsTitle: boolean; connected: string | null | undefined; wallet: string | null },
): PressPlan {
  if (!ctx.wallet) return { kind: 'switch', sentence: 'Switch to the wallet you signed in with.' }
  if (!ctx.connected || ctx.connected.toLowerCase() !== ctx.wallet.toLowerCase()) {
    return { kind: 'switch', sentence: switchWalletSentence(ctx.wallet) }
  }
  const fresh = Boolean(state.changed) || state.refusal?.code === 'signature_expired'
  if (ctx.needsTitle) return { kind: 'title', fresh }
  return canResend(state, ctx.now) ? { kind: 'resend' } : { kind: 'sign', fresh }
}

type ApprovalBody = NonNullable<ReturnType<typeof approvalBody>>

// A batch this close to its 30 minutes is read again: the author still has to answer the wallet.
const SIGNING_ROOM_MS = 2 * 60 * 1000

/** A wallet that refuses the prompt answers with EIP-1193's 4001 or says so in words. */
function isDeclined(e: unknown): boolean {
  const err = e as { code?: unknown; message?: unknown } | null
  if (err?.code === 4001 || err?.code === 'ACTION_REJECTED') return true
  return typeof err?.message === 'string' && /reject|denied|declin|cancel/i.test(err.message)
}

/** The refusal the server would give for a list other than the one the confirm shows. */
function listChanged(shown: ApprovalBatch, now: ApprovalBatch): RepublishRefusal {
  return new RepublishRefusal('The list changed', 409, 'list_changed', {
    count: now.count,
    listHash: now.listHash,
    added: now.candidateIds.filter((id) => !shown.candidateIds.includes(id)),
    removed: shown.candidateIds.filter((id) => !now.candidateIds.includes(id)),
  })
}

/**
 * One press of the confirm's verb, from the state it shows: sign in, set up the key, publish the
 * title, sign the list and send it. It follows its own state through the reducer, so nothing here
 * waits on a render. Signing in, the key and the title step take time, so the batch's age is
 * checked last, before the wallet is asked; a list the author hasn't seen is never signed.
 */
export async function runApproval(
  start: SigningState,
  deps: {
    now: () => Date
    connected: string | null | undefined
    wallet: string | null
    needsTitle: boolean
    /** Names the posts a changed list added or removed. */
    candidates: Candidate[]
    dispatch: (action: SigningAction) => void
    signIn: () => Promise<void>
    enroll: () => Promise<void>
    publishTitle: () => Promise<void>
    readApproval: () => Promise<ApprovalBatch>
    signMessage: (message: string) => Promise<string>
    approve: (body: ApprovalBody) => Promise<{ created: boolean }>
  },
): Promise<{ approved: boolean; switchTo?: string }> {
  let state = start
  const send = (action: SigningAction) => {
    state = signingReducer(state, action)
    deps.dispatch(action)
  }
  const plan = pressPlan(state, {
    now: deps.now(),
    needsTitle: deps.needsTitle,
    connected: deps.connected,
    wallet: deps.wallet,
  })
  if (plan.kind === 'switch') return { approved: false, switchTo: plan.sentence }
  const needsKey = state.batch.blockers.includes('grant_inactive') || state.refusal?.code === 'grant_inactive'
  send({ type: 'pressed', needsTitle: plan.kind === 'title', resend: plan.kind === 'resend' })
  try {
    await deps.signIn()
    if (needsKey) await deps.enroll()
    if (plan.kind === 'title') {
      await deps.publishTitle()
      send({ type: 'title-published' })
    }
    const resend = plan.kind === 'resend' && canResend(state, deps.now())
    if (plan.kind === 'resend' && !resend) send({ type: 'sign-again' })
    const old = deps.now().getTime() > signatureUntil(state.batch.issuedAt).getTime() - SIGNING_ROOM_MS
    // After the key is set up the batch still says it isn't, and the next press would set it up again.
    if (needsKey || (plan.kind !== 'resend' && plan.fresh) || (!resend && old)) {
      const batch = await deps.readApproval()
      if (batch.listHash !== state.batch.listHash && !state.changed) throw listChanged(state.batch, batch)
      send({ type: 'batch', batch })
    }
    let body = resend ? approvalBody(state) : null
    if (!body) {
      const { count, listHash, message, issuedAt } = state.batch
      let signature: string
      try {
        signature = await deps.signMessage(message)
      } catch (e) {
        if (!isDeclined(e)) throw e
        send({ type: 'declined' })
        return { approved: false }
      }
      send({ type: 'signed', signature, message, issuedAt })
      body = { expectedCount: count, listHash, message, signature }
    }
    const { created } = await deps.approve(body)
    send({ type: 'approved', created })
    return { approved: true }
  } catch (e) {
    if (e instanceof RepublishRefusal) send({ type: 'refused', error: e, candidates: deps.candidates })
    else send({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
    return { approved: false }
  }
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
    case 'sign-again':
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
