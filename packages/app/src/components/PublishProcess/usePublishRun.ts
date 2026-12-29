import { useCallback, useEffect, useState } from 'react'
import { PublishManager, useItemPublishStatus, type PublishWallet } from '@seedprotocol/publish'
import {
  formatPublishFailureMessage,
  formatPublishRecordFailure,
  publishFailureTechnicalDetail,
  publishRecordTechnicalDetail,
  withoutRetrySentences,
} from '~/helpers/formatPublishFailureMessage'
import { attestationWayOn, seedHasOpenAttempt } from '~/helpers/attestationFailure'
import { publishStateValue } from '~/helpers/persistedSnapshot'
import { noTabWait } from '~/helpers/publishCardRun'
import { usePublishLockHolders, usePublishWalletAddresses } from '~/hooks/usePublishLockHolders'
import { useWalletSession } from '~/wallet'
import { getWalletState } from '~/wallet/store'
import {
  canStopPublish,
  getPublishRunStepIndex,
  isPublishAwaitingRetry,
  isPublishRunTerminal,
  isRecoverableAttestationRecord,
  publishRunContext,
  publishRunStepLabel,
} from './publishRunSteps'

/**
 * One seed's publish run as the chip, inspector and Runs show it. One `useItemPublishStatus`
 * per mount; the inspector takes the result from its host instead of subscribing again.
 */
export function usePublishRun(seedLocalId: string, { isStarting = false }: { isStarting?: boolean } = {}) {
  const session = useWalletSession()
  const { publishProcess, publishValue: value, latestRecord, heldBy } = useItemPublishStatus(seedLocalId)
  const shownHolder = usePublishLockHolders().get(seedLocalId)
  const walletAddresses = usePublishWalletAddresses()
  const context = publishRunContext(publishProcess)

  /**
   * Waiting for Retry (0275). A running machine says so itself; with none here, the saved row
   * decides, as it does on Activity, the Running card and holds.
   */
  const isRecoverable =
    value !== undefined ? isPublishAwaitingRetry(value) : isRecoverableAttestationRecord(latestRecord)
  /** The state Retry would resume from: the machine's, else the saved row's. */
  const waitingValue =
    value ?? (latestRecord?.status === 'in_progress' ? publishStateValue(latestRecord.persistedSnapshot) : undefined)
  const isError = value === 'failure' || isRecoverable
  const errorStep = isError ? (context?.errorStep ?? latestRecord?.errorStep ?? value) : undefined
  const stepOptions = { errorStep, isStarting }

  /**
   * Whether a transaction for this seed may still land, read while the run waits for Retry and again
   * on each state change. Undefined while reading, and on any other run.
   */
  const [attemptOpen, setAttemptOpen] = useState<boolean | undefined>(undefined)
  useEffect(() => {
    setAttemptOpen(undefined)
    if (!isRecoverable || !seedLocalId) return
    let current = true
    void seedHasOpenAttempt(seedLocalId).then((open) => {
      if (current) setAttemptOpen(open)
    })
    return () => {
      current = false
    }
  }, [isRecoverable, seedLocalId, value])

  /**
   * Retry, Dismiss and Send again act on the run this tab has, and every tab reads the same row. So
   * with no run here none is offered, and one another tab holds is said to wait there.
   */
  const isHere = publishProcess != null
  const waitsInOtherTab = isRecoverable && !isHere && heldBy === 'other-tab'
  /**
   * Why a run no tab holds has no buttons, in the Running card's words (0304, 0352). `heldBy` flashes
   * `'none'` while a lock moves; the card's holders show it only once it has lasted.
   */
  const noTabLine =
    isRecoverable && !isHere && latestRecord && heldBy === 'none' && shownHolder === 'none'
      ? noTabWait(latestRecord, walletAddresses).line
      : undefined
  /** Waiting with no tab known to have it, so nothing on the page may name Retry. */
  const noRetry = isRecoverable && !isHere && !waitsInOtherTab
  /**
   * Retry, Dismiss or both (0275). A failed clear of removed fields comes after the version is
   * published, so it keeps Retry alone: Dismiss would mark a published run canceled.
   */
  const wayOn = isRecoverable && isHere
    ? waitingValue === 'retractionFailureRecoverable'
      ? { retry: true, dismiss: false }
      : attestationWayOn({
          error: context?.error,
          errorCode: latestRecord?.errorCode,
          attemptOpen,
        })
    : { retry: false, dismiss: false }
  /** Seed can't tell whether the attestation landed: Send again gives the attempt up. */
  const canSendAgain = isHere && value === 'attestationOutcomeUnknown'

  /** The machine is still working (or preflight is). */
  const isLive = isStarting || (publishProcess != null && !isPublishRunTerminal(value))
  /** Not once it has ended: Seed has nothing left to stop. */
  const canStop = isLive && !isRecoverable && canStopPublish(value)
  /** Something to show in the Publish slot: a working run, or one waiting for Retry. */
  const isActive = isLive || latestRecord?.status === 'in_progress' || isRecoverable
  /** Runs shows the current run above history while there is one, and right after it ends. */
  const showCurrent =
    !!seedLocalId &&
    (publishProcess != null ||
      latestRecord?.status === 'in_progress' ||
      value === 'success' ||
      value === 'failure')

  const fullFailureMessage = isError
    ? context?.error != null
      ? formatPublishFailureMessage(context.error, { step: errorStep })
      : latestRecord?.errorMessage != null
        ? formatPublishRecordFailure(latestRecord)
        : waitingValue === 'retractionFailureRecoverable'
          ? 'This version is published, but the fields you cleared still show on the record. Retry clears them.'
          : isRecoverable
            ? 'The signature did not land. Retry will sign the uploaded version, not later edits.'
            : 'This run did not finish.'
    : undefined
  const failureMessage =
    noRetry && fullFailureMessage ? withoutRetrySentences(fullFailureMessage) : fullFailureMessage

  const failureDetails =
    (latestRecord?.errorDetails ? publishRecordTechnicalDetail(latestRecord) : undefined) ??
    publishFailureTechnicalDetail(context?.error, { step: errorStep }) ??
    (latestRecord ? publishRecordTechnicalDetail(latestRecord) : undefined)

  const stop = useCallback(() => PublishManager.stopPublish(seedLocalId), [seedLocalId])

  const address = context?.address
  /**
   * Calls `send` with the signed-in wallet, or at once with none when signed out. A sign-out or
   * another account while the wallet is being made ends it: that wallet is no longer the person's.
   */
  const withPublishWallet = useCallback(
    async (send: (wallet: PublishWallet | undefined) => void) => {
      if (!session) return send(undefined)
      const wallet = await session.publishWallet(address)
      if (getWalletState().session === session) send(wallet)
    },
    [session, address],
  )
  const retry = useCallback(() => {
    void withPublishWallet((wallet) => PublishManager.retryAttestations(seedLocalId, wallet))
  }, [seedLocalId, withPublishWallet])
  /**
   * Ends a run with no transaction that could still land as failed, keeping its error. Reads the
   * attempts again first; Seed's `giveUpPublish` also refuses while one is open.
   */
  const dismiss = useCallback(async () => {
    if (await seedHasOpenAttempt(seedLocalId)) {
      setAttemptOpen(true)
      return
    }
    PublishManager.giveUpPublish(seedLocalId)
  }, [seedLocalId])
  const sendAgain = useCallback(() => {
    void withPublishWallet(
      (wallet) => void PublishManager.resolveAttestationAttempt(seedLocalId, { resend: true }, wallet),
    )
  }, [seedLocalId, withPublishWallet])

  return {
    value,
    publishProcess,
    latestRecord,
    context,
    isError,
    isRecoverable,
    waitsInOtherTab,
    noTabLine,
    noRetry,
    isLive,
    canStop,
    isActive,
    showCurrent,
    stepIndex: getPublishRunStepIndex(isRecoverable ? waitingValue : value, stepOptions),
    // A run waiting for the author says so, rather than naming a step that isn't running (0275).
    stepLabel: isRecoverable ? 'Couldn’t attest' : publishRunStepLabel(value, stepOptions),
    wayOn,
    canSendAgain,
    failureMessage,
    failureDetails,
    retry,
    dismiss,
    sendAgain,
    stop,
  }
}

export type PublishRun = ReturnType<typeof usePublishRun>
