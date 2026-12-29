import type { ActorRef, ContextFrom } from 'xstate'
import { describePublishRun, type PublishProcessStatus, type publishMachine } from '@seedprotocol/publish'
import { publishStateValue } from '~/helpers/persistedSnapshot'

/*
 * Everything the app knows about Seed's publish machine state names lives here. Whether a run
 * has ended or waits for Retry comes from Seed's `describePublishRun` (0.7.13). The step table
 * stays the app's: Seed's phases put `creatingArweaveDataItems` in uploading, where 0077 shows
 * Preparing. Seed still types the actor's context as `any`
 * ("Change request: describe a publish run for display, so hosts stop mapping machine states" §2). Read against @seedprotocol/publish 0.8.6's machine;
 * `publishRunSteps.test.ts` fails when Seed adds a working state this table doesn't name.
 */

/** Author-facing run steps (decision 0077). */
export const PUBLISH_RUN_STEPS = [
  { id: 'preparing', name: 'Preparing' },
  { id: 'uploading', name: 'Uploading' },
  { id: 'attesting', name: 'Attesting' },
] as const

type PublishRunStepConfig = (typeof PUBLISH_RUN_STEPS)[number]

/** Index past the last step so every row renders as completed on terminal success. */
const PUBLISH_RUN_TERMINAL_INDEX = PUBLISH_RUN_STEPS.length

/**
 * Machine states → author-facing run step index (study 15 / 0077: bundler work collapses into
 * Uploading). The HTML rewrite and second data-item pass come after the first upload, so they stay
 * on Uploading rather than stepping back to Preparing. Revoking cleared properties follows the
 * attestations. Seed removed the L1 upload states; one that still turns up falls back to Preparing.
 */
const RUN_STEP_ORDER: Record<string, number> = {
  authorizing: 0,
  checking: 0,
  preparingHtmlEmbedded: 0,
  creatingArweaveDataItems: 0,
  uploadingViaBundler: 1,
  rewritingHtmlEmbedded: 1,
  creatingArweaveDataItemsPhase2: 1,
  uploadingViaBundlerPhase2: 1,
  creatingAttestations: 2,
  creatingAttestationsDirectToEas: 2,
  attestationFailureRecoverable: 2,
  attestationFailureRecoverableDirectToEas: 2,
  reconcilingAttestations: 2,
  attestationOutcomeUnknown: 2,
  // Give up (0.8.2) passes through here on its way to failed, or back to the waiting state.
  checkingGiveUp: 2,
  revokingRetractedProperties: 2,
  retractionFailureRecoverable: 2,
}

/** Whether the step table names this machine state (one it doesn't reads as Preparing). */
export function hasPublishRunStep(value: string): boolean {
  return value in RUN_STEP_ORDER
}

/** The steps a recoverable failure is saved under, on rows whose snapshot doesn't say. */
export const RETRYABLE_ERROR_STEPS = new Set([
  'creatingAttestations',
  'creatingAttestationsDirectToEas',
  'reconcilingAttestations',
  'revokingRetractedProperties',
])

/** Waits for `retry` (PublishManager.retryAttestations) instead of ending the run. */
export function isPublishAwaitingRetry(value: string | null | undefined): boolean {
  return describePublishRun(value ?? undefined).awaitingRetry
}

/**
 * Whether Stop may end a run in this state. Stop removes the run and leaves its attestation attempt
 * open, which blocks the next Publish until Seed lets a new run take the attempt over. So no Stop
 * while Retry is the way on, nor while Seed reconciles an attempt or checks one before giving up.
 */
export function canStopPublish(value: string | null | undefined): boolean {
  return !isPublishAwaitingRetry(value) && value !== 'reconcilingAttestations' && value !== 'checkingGiveUp'
}

/** The fields of a saved publish row that say whether it waits for Retry. */
export type PublishRecordLike = {
  status: PublishProcessStatus
  errorMessage?: string | null
  errorStep?: string | null
  errorCode?: string | null
  persistedSnapshot?: string | null
}

/**
 * A saved publish row waiting for Retry: a failed attestation, or a failed clear of removed fields
 * (0275). Activity, the Running card, holds and the publish chip all decide it here. The error
 * fields count only when the snapshot has no state: Seed leaves them on the row after a Retry
 * starts, so a row whose snapshot names a live state is live.
 */
export function isRecoverableAttestationRecord(record: PublishRecordLike | null | undefined): boolean {
  if (record == null || record.status !== 'in_progress') return false
  const value = publishStateValue(record.persistedSnapshot)
  if (value !== undefined) return isPublishAwaitingRetry(value)
  return Boolean(record.errorMessage && record.errorStep != null && RETRYABLE_ERROR_STEPS.has(record.errorStep))
}

/** `success`, `failure` or `stopping`: the machine won't change again. */
export function isPublishRunTerminal(value: string | null | undefined): boolean {
  return describePublishRun(value ?? undefined).terminal
}

export type PublishRunContext = Partial<ContextFrom<typeof publishMachine>>

/**
 * The run's context. Not a subscription: it is current because the run hooks re-render on each
 * state change, and Seed assigns the fields read here (error, errorStep) on the transition into
 * failure (handoff §2).
 */
export function publishRunContext(
  publishProcess: ActorRef<any, any> | null | undefined,
): PublishRunContext | undefined {
  return publishProcess?.getSnapshot()?.context as PublishRunContext | undefined
}

type GetPublishRunStepOptions = {
  /** From publish machine context when `machineValue` is `failure`. */
  errorStep?: string
  /** Preflight before the machine is active — treat as Preparing. */
  isStarting?: boolean
}

export function getPublishRunStepIndex(
  machineValue: string | undefined,
  options?: GetPublishRunStepOptions,
): number {
  if (options?.isStarting && (!machineValue || machineValue === 'idle')) {
    return 0
  }

  if (!machineValue) return 0

  if (machineValue === 'success' || machineValue === 'stopping') {
    return PUBLISH_RUN_TERMINAL_INDEX
  }

  if (machineValue === 'failure') {
    const stepFromContext = options?.errorStep
    return stepFromContext ? RUN_STEP_ORDER[stepFromContext] ?? 0 : 0
  }

  return RUN_STEP_ORDER[machineValue] ?? 0
}

function getPublishRunStep(
  machineValue: string | undefined,
  options?: GetPublishRunStepOptions,
): PublishRunStepConfig {
  const index = Math.min(
    getPublishRunStepIndex(machineValue, options),
    PUBLISH_RUN_STEPS.length - 1,
  )
  return PUBLISH_RUN_STEPS[index]!
}

export function publishRunStepLabel(
  machineValue: string | undefined,
  options?: GetPublishRunStepOptions,
): string {
  return getPublishRunStep(machineValue, options).name
}

/**
 * Labels for a saved run's `errorStep` on Activity. The L1 states (creatingArweaveTransactions,
 * sendingReimbursementRequest, pollingForConfirmation, uploadingData and their Phase2 variants) are
 * gone from Seed, but failed rows saved before the switch to the bundler still name them.
 */
const PUBLISH_STEP_LABELS: Record<string, string> = {
  stopping: 'Stopping…',
  authorizing: 'Authorizing',
  checking: 'Checking',
  preparingHtmlEmbedded: 'Preparing embedded images',
  creatingArweaveTransactions: 'Creating Arweave transactions',
  creatingArweaveDataItems: 'Creating Arweave data items',
  sendingReimbursementRequest: 'Sending reimbursement request',
  pollingForConfirmation: 'Waiting for confirmation',
  uploadingData: 'Uploading data',
  uploadingViaBundler: 'Uploading via bundler',
  rewritingHtmlEmbedded: 'Rewriting embedded images',
  uploadingDataPhase2: 'Uploading data (phase 2)',
  uploadingViaBundlerPhase2: 'Uploading via bundler (phase 2)',
  creatingArweaveTransactionsPhase2: 'Creating Arweave transactions (phase 2)',
  creatingArweaveDataItemsPhase2: 'Creating Arweave data items (phase 2)',
  creatingAttestations: 'Creating attestations',
  creatingAttestationsDirectToEas: 'Creating attestations',
  attestationFailureRecoverable: 'Attestation failed — retry available',
  attestationFailureRecoverableDirectToEas: 'Attestation failed — retry available',
  reconcilingAttestations: 'Checking the last attestation',
  attestationOutcomeUnknown: 'Attestation not confirmed — retry available',
  revokingRetractedProperties: 'Clearing removed fields',
  retractionFailureRecoverable: 'Clearing removed fields failed — retry available',
}

export function errorStepToLabel(errorStep: string | undefined): string {
  if (errorStep == null || errorStep === '') return ''
  return PUBLISH_STEP_LABELS[errorStep] ?? errorStep
}
