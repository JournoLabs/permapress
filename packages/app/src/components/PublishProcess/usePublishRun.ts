import { useCallback, useEffect, useState } from 'react'
import { PublishManager, useItemPublishStatus } from '@seedprotocol/publish'
import { useActiveWallet } from 'thirdweb/react'
import {
  formatPublishFailureMessage,
  formatPublishRecordFailure,
  publishFailureTechnicalDetail,
  publishRecordTechnicalDetail,
} from '~/helpers/formatPublishFailureMessage'
import { attestationWayOn, seedHasOpenAttempt } from '~/helpers/attestationFailure'
import { publishStateValue } from '~/helpers/persistedSnapshot'
import { toPublishWallet } from '~/helpers/walletAdminAccount'
import {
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
  const wallet = useActiveWallet()
  const { publishProcess, publishValue: value, latestRecord } = useItemPublishStatus(seedLocalId)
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
   * Retry, Dismiss or both (0275). A failed clear of removed fields comes after the version is
   * published, so it keeps Retry alone: Dismiss would mark a published run canceled.
   */
  const wayOn = isRecoverable
    ? waitingValue === 'retractionFailureRecoverable'
      ? { retry: true, dismiss: false }
      : attestationWayOn({
          error: context?.error,
          errorCode: latestRecord?.errorCode,
          attemptOpen,
        })
    : { retry: false, dismiss: false }
  /** Seed can't tell whether the attestation landed: Send again gives the attempt up. */
  const canSendAgain = value === 'attestationOutcomeUnknown'

  /** The machine is still working (or preflight is). */
  const isLive = isStarting || (publishProcess != null && !isPublishRunTerminal(value))
  /**
   * Stop removes the run and leaves its attestation attempt open, which blocks the next Publish
   * until Seed lets a new run take the attempt over. So no Stop while Retry is the way on, nor
   * while Seed reconciles an attempt or checks one before giving up.
   */
  const canStop =
    !isRecoverable &&
    value !== 'reconcilingAttestations' &&
    value !== 'checkingGiveUp' &&
    (isLive || value === 'failure')
  /** Something to show in the Publish slot: a working run, or one waiting for Retry. */
  const isActive = isLive || latestRecord?.status === 'in_progress' || isRecoverable
  /** Runs shows the current run above history while there is one, and right after it ends. */
  const showCurrent =
    !!seedLocalId &&
    (publishProcess != null ||
      latestRecord?.status === 'in_progress' ||
      value === 'success' ||
      value === 'failure')

  const failureMessage = isError
    ? context?.error != null
      ? formatPublishFailureMessage(context.error, { step: errorStep })
      : latestRecord?.errorMessage != null
        ? formatPublishRecordFailure(latestRecord)
        : value === 'retractionFailureRecoverable'
          ? 'This version is published, but the fields you cleared still show on the record. Retry clears them.'
          : isRecoverable
            ? 'The signature did not land. Retry will sign the uploaded version, not later edits.'
            : 'This run did not finish.'
    : undefined

  const failureDetails =
    (latestRecord?.errorDetails ? publishRecordTechnicalDetail(latestRecord) : undefined) ??
    publishFailureTechnicalDetail(context?.error, { step: errorStep }) ??
    (latestRecord ? publishRecordTechnicalDetail(latestRecord) : undefined)

  const stop = useCallback(() => PublishManager.stopPublish(seedLocalId), [seedLocalId])

  const address = context?.address
  const publishWallet = useCallback(() => {
    const account = wallet?.getAccount()
    return account ? toPublishWallet({ account, wallet, publisherAddress: address }) : undefined
  }, [wallet, address])
  const retry = useCallback(() => {
    PublishManager.retryAttestations(seedLocalId, publishWallet())
  }, [seedLocalId, publishWallet])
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
    void PublishManager.resolveAttestationAttempt(seedLocalId, { resend: true }, publishWallet())
  }, [seedLocalId, publishWallet])

  return {
    value,
    publishProcess,
    latestRecord,
    context,
    isError,
    isRecoverable,
    isLive,
    canStop,
    isActive,
    showCurrent,
    stepIndex: getPublishRunStepIndex(value, stepOptions),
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
