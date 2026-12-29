import { defineRun, isLive, WAITING_FOR_ANSWER, type ReconcileAnswer, type RunDefinition, type RunRow, type RunView } from 'durable-runs'
import type { Hex } from 'viem'
import type { ClaimLinkState } from '~/claim/standInClaims'
import type { FeedMapPublishRecord } from '~/helpers/feedMapFirstPublish'
import { formatPublishFailureMessage } from '~/helpers/formatPublishFailureMessage'
import type { CardRun } from '~/helpers/runningCard'
import { reconcilePublish, type PublishRecordDeps } from '~/services/feedMapClose/feedMapRunShared'

/**
 * A contributor claims a byline from its link (0348), as a durable run (0262): a new identity is
 * published, the claim recorded, and the network read until it shows. Closing the tab at any step
 * publishes no identity twice. The link's key stays in this device's storage: it is read when the
 * claim is signed and is never in the input, a step's result or an error.
 */
export type ClaimRunInput = {
  askUid: string
  standInUid: string
  standInName: string
  publicationName: string
  identity: { name: string; seedUid: string } | { name: string; seedLocalId: string }
}

export type ClaimRunOutput = { outcome: 'claimed' | 'usedBySomeoneElse'; identityUid: string }

export type ClaimRunDeps = PublishRecordDeps & {
  /** The account that attests this person's records. */
  myAddress: () => Promise<string>
  readLink: (askUid: string) => Promise<ClaimLinkState>
  liveClaimer: (standInUid: string) => Promise<string | null>
  keyFor: (askUid: string) => Hex | null
  forgetKey: (askUid: string) => void
  attest: (input: { askUid: string; askKey: Hex; identityUid: string }) => Promise<void>
}

export const STAND_IN_CLAIM_KIND = 'stand-in-claim'

/** One link is answered once at a time. */
export const claimDedupeKey = (askUid: string) => `${STAND_IN_CLAIM_KIND}:${askUid.toLowerCase()}`

export const MISSING_KEY = 'This link is missing its last part. Ask for it again.'

const POLL_MS = 2000
/** After a crash or a failed send, how long the indexer gets to list a Claim that did land. */
const LANDED_POLLS = 6
/** How long to wait for a sent Claim to show. */
const SHOWN_POLLS = 45

/** Whether the link has been used, and by whom. Null while it hasn't. */
function usedBy(link: ClaimLinkState, me: string): 'me' | 'someoneElse' | null {
  if (!('attester' in link)) return link.kind === 'used' ? 'someoneElse' : null
  return link.attester.toLowerCase() === me.toLowerCase() ? 'me' : 'someoneElse'
}

type Claimed = { by: 'me' | 'someoneElse' }

async function reconcileClaim(askUid: string, deps: ClaimRunDeps): Promise<ReconcileAnswer<Claimed>> {
  const me = await deps.myAddress()
  for (let poll = 0; poll < LANDED_POLLS; poll += 1) {
    const link = await deps.readLink(askUid)
    const by = usedBy(link, me)
    if (by) return { happened: true, result: { by } }
    if (link.kind !== 'open') break
    await deps.sleep(POLL_MS)
  }
  return { happened: false }
}

/** A library's error may quote what it was given. */
function withoutKey(err: unknown, key: Hex): Error {
  const message = formatPublishFailureMessage(err)
  return new Error(message.split(key).join('…').split(key.slice(2)).join('…'))
}

async function claim(input: ClaimRunInput, identityUid: string, deps: ClaimRunDeps): Promise<Claimed> {
  const link = await deps.readLink(input.askUid)
  const by = usedBy(link, await deps.myAddress())
  if (by) return { by }
  if (link.kind === 'cancelled') throw new Error(`${input.publicationName} cancelled this ask.`)
  const askKey = link.kind === 'open' ? deps.keyFor(input.askUid) : null
  if (!askKey) throw new Error(MISSING_KEY)
  try {
    await deps.attest({ askUid: input.askUid, askKey, identityUid })
  } catch (err) {
    throw withoutKey(err, askKey)
  }
  return { by: 'me' }
}

async function confirm(standInUid: string, identityUid: string, deps: ClaimRunDeps): Promise<Claimed> {
  for (let poll = 0; poll < SHOWN_POLLS; poll += 1) {
    const claimer = await deps.liveClaimer(standInUid)
    if (claimer) return { by: claimer.toLowerCase() === identityUid.toLowerCase() ? 'me' : 'someoneElse' }
    await deps.sleep(POLL_MS)
  }
  throw new Error('The claim hasn’t shown up on the network yet.')
}

export function createStandInClaimRun(deps: ClaimRunDeps): RunDefinition<ClaimRunInput, ClaimRunOutput> {
  return defineRun({
    kind: STAND_IN_CLAIM_KIND,
    version: 1,
    async run(ctx, input: ClaimRunInput): Promise<ClaimRunOutput> {
      await ctx.need('seed')
      const account = await ctx.need('wallet')
      const { askUid, standInUid, identity } = input

      let identityUid: string
      if ('seedUid' in identity) {
        identityUid = identity.seedUid
      } else {
        const record: FeedMapPublishRecord = { kind: 'identity', ...identity }
        const published = await ctx.step(
          'identity',
          { onResume: { reconcile: () => reconcilePublish(record, deps) } },
          () => deps.publishRecord(record, account, undefined),
        )
        identityUid = published.seedUid
      }

      let { by } = await ctx.step('claim', { onResume: { reconcile: () => reconcileClaim(askUid, deps) } }, () =>
        claim(input, identityUid, deps),
      )
      if (by === 'me') {
        ;({ by } = await ctx.step('confirm', { onResume: 'repeat' }, () => confirm(standInUid, identityUid, deps)))
      }
      await ctx.step('forget', { onResume: 'repeat' }, async () => deps.forgetKey(askUid))
      return { outcome: by === 'me' ? 'claimed' : 'usedBySomeoneElse', identityUid }
    },
  })
}

/** Runs store input untyped; this is the one place it is cast. */
export const claimRunInput = (run: Pick<RunRow, 'input'>) => run.input as unknown as ClaimRunInput
export const claimRunOutput = (run: Pick<RunRow, 'output'>) => run.output as unknown as ClaimRunOutput | undefined

/** The run's steps in order, in words. */
export function claimRunSteps(input: ClaimRunInput): { key: string; label: string }[] {
  return [
    ...('seedUid' in input.identity ? [] : [{ key: 'identity', label: `Publishing ${input.identity.name}` }]),
    { key: 'claim', label: 'Recording the claim' },
    { key: 'confirm', label: 'Checking that the byline is yours' },
  ]
}

const FAILED_AT: Record<string, (input: ClaimRunInput) => string> = {
  identity: (input) => `Couldn’t publish ${input.identity.name}`,
  confirm: () => 'The claim hasn’t shown up yet',
}

/** The run as a Running card row (0262). */
export function claimCardRun(run: RunRow & Partial<Pick<RunView, 'heldBy'>>, loadedAt: number): CardRun | null {
  if (run.dismissedAt) return null
  const live = isLive(run.status)
  if (!live && run.updatedAt < loadedAt) return null
  const input = claimRunInput(run)
  const base = {
    key: `run:${run.id}`,
    name: input.standInName,
    href: `/claim/${input.askUid}`,
    needs: 'tab' as const,
    startedAt: run.createdAt,
    elsewhere: run.heldBy === 'other-tab',
  }
  if (run.status === 'waiting') {
    return run.waitingFor === WAITING_FOR_ANSWER
      ? { ...base, phase: 'failed', line: `Couldn’t tell whether ${input.identity.name} published. Open it to check.` }
      : { ...base, phase: 'live', line: 'Waiting for your account' }
  }
  if (live) {
    const step = claimRunSteps(input).find(({ key }) => key === run.currentStep?.key)
    return { ...base, phase: 'live', step: step?.label ?? 'Claiming', since: run.currentStep?.startedAt ?? run.updatedAt }
  }
  if (run.status === 'completed') {
    return claimRunOutput(run)?.outcome === 'usedBySomeoneElse'
      ? { ...base, phase: 'failed', line: 'Someone else used this link first' }
      : { ...base, phase: 'done', line: `Claimed as ${input.identity.name}` }
  }
  return { ...base, phase: 'failed', line: (FAILED_AT[run.failedStep ?? ''] ?? (() => 'Couldn’t record the claim'))(input) }
}
