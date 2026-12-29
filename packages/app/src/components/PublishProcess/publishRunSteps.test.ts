import { describe, expect, test } from 'bun:test'
import { describePublishRun, publishMachine, type PublishProcessRecord } from '@seedprotocol/publish'
import { publishCardRun } from '~/helpers/publishCardRun'
import { isAttestationOutcomeUnknownRecord, publishStatusLabel } from '~/helpers/publishStatus'
import { workingRuns } from '~/helpers/runHolds'
import {
  canStopPublish,
  errorStepToLabel,
  hasPublishRunStep,
  isPublishAwaitingRetry,
  isPublishRunTerminal,
  isRecoverableAttestationRecord,
  publishRunStepLabel,
} from './publishRunSteps'

const snapshot = (value: string) => JSON.stringify({ value, status: 'active' })

describe('publish run steps', () => {
  test("every working state of Seed's publish machine has a step", () => {
    // Seed types the machine's config loosely; its top-level states are the machine's values.
    const states = Object.keys((publishMachine as { config: { states: object } }).config.states)
    expect(states.length).toBeGreaterThan(10)
    const missing = states.filter(
      (state) => !describePublishRun(state).terminal && !hasPublishRunStep(state),
    )
    expect(missing).toEqual([])
  })

  test('checking a give-up is part of Attesting', () => {
    expect(publishRunStepLabel('checkingGiveUp')).toBe('Attesting')
  })

  test('the HTML rewrite after an upload stays on Uploading', () => {
    expect(publishRunStepLabel('uploadingViaBundler')).toBe('Uploading')
    expect(publishRunStepLabel('rewritingHtmlEmbedded')).toBe('Uploading')
    expect(publishRunStepLabel('creatingArweaveDataItemsPhase2')).toBe('Uploading')
  })

  test('clearing removed fields is part of Attesting', () => {
    expect(publishRunStepLabel('revokingRetractedProperties')).toBe('Attesting')
    expect(publishRunStepLabel('retractionFailureRecoverable')).toBe('Attesting')
  })

  test('a failed clear of removed fields waits for Retry', () => {
    expect(isPublishAwaitingRetry('retractionFailureRecoverable')).toBe(true)
    expect(isPublishAwaitingRetry('attestationFailureRecoverableDirectToEas')).toBe(true)
    expect(isPublishAwaitingRetry('revokingRetractedProperties')).toBe(false)
  })

  test('a saved run waiting in retractionFailureRecoverable is recoverable', () => {
    expect(
      isRecoverableAttestationRecord({
        status: 'in_progress',
        persistedSnapshot: snapshot('retractionFailureRecoverable'),
      }),
    ).toBe(true)
    expect(
      isRecoverableAttestationRecord({
        status: 'in_progress',
        persistedSnapshot: snapshot('revokingRetractedProperties'),
      }),
    ).toBe(false)
  })

  describe('Activity, the Running card and holds agree on waiting for Retry', () => {
    const row = (over: Partial<PublishProcessRecord>): PublishProcessRecord => ({
      id: 7,
      seedLocalId: 'post-1',
      modelName: 'Post',
      status: 'in_progress',
      startedAt: 100,
      persistedSnapshot: '',
      ...over,
    })
    const card = (record: PublishProcessRecord) =>
      publishCardRun({ record, name: 'Letters', loadedAt: 1000, stepSince: () => 500 })

    test('a row whose snapshot has no state waits for Retry by its error step', () => {
      const waiting = row({ errorMessage: 'execution reverted', errorStep: 'creatingAttestations' })
      expect(isRecoverableAttestationRecord(waiting)).toBe(true)
      expect(card(waiting)?.phase).toBe('failed')
      expect(workingRuns([waiting], [])).toEqual([])
    })

    test('a Retry that is running is live, though Seed left the last error on the row', () => {
      const retrying = row({
        errorMessage: 'execution reverted',
        errorStep: 'creatingAttestations',
        persistedSnapshot: JSON.stringify({ value: 'creatingAttestations' }),
      })
      expect(isRecoverableAttestationRecord(retrying)).toBe(false)
      expect(card(retrying)).toMatchObject({ phase: 'live', step: 'Attesting' })
      expect(workingRuns([retrying], [])).toHaveLength(1)
    })

    test('an error step Retry can’t resume from is not waiting for Retry', () => {
      const failed = row({ errorMessage: 'upload failed', errorStep: 'uploadingViaBundler' })
      expect(isRecoverableAttestationRecord(failed)).toBe(false)
      expect(workingRuns([failed], [])).toHaveLength(1)
    })
  })

  test('checking and waiting on an unconfirmed attestation are part of Attesting', () => {
    expect(publishRunStepLabel('reconcilingAttestations')).toBe('Attesting')
    expect(publishRunStepLabel('attestationOutcomeUnknown')).toBe('Attesting')
    expect(publishRunStepLabel('failure', { errorStep: 'reconcilingAttestations' })).toBe('Attesting')
    expect(isPublishAwaitingRetry('attestationOutcomeUnknown')).toBe(true)
  })

  test('a saved run Seed can’t confirm is labelled as unconfirmed, not failed', () => {
    const record = { status: 'in_progress' as const, persistedSnapshot: snapshot('attestationOutcomeUnknown') }
    expect(isRecoverableAttestationRecord(record)).toBe(true)
    expect(isAttestationOutcomeUnknownRecord(record)).toBe(true)
    expect(
      publishStatusLabel('in_progress', { isRecoverableAttestation: true, isOutcomeUnknown: true }),
    ).toMatch(/Not confirmed/)
    expect(
      isAttestationOutcomeUnknownRecord({ status: 'in_progress', persistedSnapshot: snapshot('attestationFailureRecoverable') }),
    ).toBe(false)
  })

  test('current machine states have labels, not raw names', () => {
    for (const step of [
      'authorizing',
      'preparingHtmlEmbedded',
      'rewritingHtmlEmbedded',
      'revokingRetractedProperties',
      'retractionFailureRecoverable',
      'reconcilingAttestations',
      'attestationOutcomeUnknown',
    ]) {
      expect(errorStepToLabel(step)).not.toBe(step)
    }
  })

  test('a finished or stopped run is terminal; one awaiting Retry is not', () => {
    expect(isPublishRunTerminal('success')).toBe(true)
    expect(isPublishRunTerminal('failure')).toBe(true)
    expect(isPublishRunTerminal('stopping')).toBe(true)
    expect(isPublishRunTerminal('uploadingViaBundler')).toBe(false)
    expect(isPublishRunTerminal('attestationFailureRecoverable')).toBe(false)
    expect(isPublishRunTerminal(undefined)).toBe(false)
  })

  test('Stop isn’t offered where it would leave the attestation attempt open', () => {
    const attesting = [
      'creatingAttestations',
      'creatingAttestationsDirectToEas',
      'revokingRetractedProperties',
      'reconcilingAttestations',
      'checkingGiveUp',
      'attestationFailureRecoverable',
      'attestationFailureRecoverableDirectToEas',
      'attestationOutcomeUnknown',
      'retractionFailureRecoverable',
    ]
    expect(attesting.filter(canStopPublish)).toEqual([
      'creatingAttestations',
      'creatingAttestationsDirectToEas',
      'revokingRetractedProperties',
    ])
    expect(canStopPublish('uploadingViaBundler')).toBe(true)
    // A row or a preflight with no state yet: the callers decide by the row.
    expect(canStopPublish(undefined)).toBe(true)
  })
})
