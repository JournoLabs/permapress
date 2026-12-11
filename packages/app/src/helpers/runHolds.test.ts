import { describe, expect, test } from 'bun:test'
import type { PublishProcessRecord } from '@seedprotocol/publish'
import type { RunView } from '@permapress/runs'
import {
  automationHold,
  HOLD_SENTENCE,
  needsLeaveWarning,
  recordHold,
  signOutHold,
  workingRuns,
} from './runHolds'

const publish = (over: Partial<PublishProcessRecord> = {}): PublishProcessRecord => ({
  id: 4,
  seedLocalId: 'post-1',
  modelName: 'Post',
  status: 'in_progress',
  startedAt: 100,
  persistedSnapshot: JSON.stringify({ value: 'uploadingViaBundler' }),
  ...over,
})

const appRun = (over: Partial<RunView> = {}): RunView =>
  ({
    format: 1,
    id: 'r1',
    kind: 'feed-map-close',
    version: 1,
    status: 'running',
    claim: 1,
    scope: 's',
    subjects: ['draft-1', 'post-2'],
    input: { intent: 'save' },
    createdAt: 0,
    updatedAt: 0,
    heldBy: 'here',
    ...over,
  }) as RunView

describe('what’s held while a run works (0262)', () => {
  test('nothing is held with nothing working', () => {
    const working = workingRuns([], [])
    expect(recordHold(working, 'post-1')).toBeNull()
    expect(signOutHold(working)).toBeNull()
    expect(automationHold(working)).toBeNull()
    expect(needsLeaveWarning(working)).toBe(false)
  })

  test('a publish holds its own record’s trash, sign out and the tab', () => {
    const working = workingRuns([publish()], [])
    expect(recordHold(working, 'post-1')).toBe(HOLD_SENTENCE.trash)
    expect(recordHold(working, 'post-9')).toBeNull()
    expect(recordHold(working, undefined)).toBeNull()
    expect(signOutHold(working)).toBe(HOLD_SENTENCE.signOut)
    expect(needsLeaveWarning(working)).toBe(true)
  })

  test('a publish that ended, or waits for Retry, holds nothing', () => {
    const ended = publish({ status: 'completed' })
    const waiting = publish({ persistedSnapshot: JSON.stringify({ value: 'attestationFailureRecoverable' }) })
    expect(workingRuns([ended, waiting], [])).toEqual([])
  })

  test('an app run holds each record it names', () => {
    const working = workingRuns([], [appRun()])
    expect(recordHold(working, 'post-2')).toBe(HOLD_SENTENCE.trash)
    expect(signOutHold(working)).toBe(HOLD_SENTENCE.signOut)
  })

  test('an app run waiting on the author or an account holds nothing', () => {
    const waiting = appRun({ status: 'waiting', waitingFor: 'answer' })
    const done = appRun({ status: 'completed' })
    expect(workingRuns([], [waiting, done])).toEqual([])
  })

  test('only a Turn on holds Turn on and Disconnect automation', () => {
    expect(automationHold(workingRuns([publish()], [appRun()]))).toBeNull()
    expect(automationHold(workingRuns([], [appRun({ input: { intent: 'turnOn' } })]))).toEqual({
      turnOn: HOLD_SENTENCE.turnOn,
      disconnect: HOLD_SENTENCE.disconnect,
    })
  })

  test('a support request reconnecting holds Turn on and Disconnect automation, in its own words', () => {
    const request = (keys: string[]) =>
      appRun({ kind: 'support-request', subjects: ['12'], input: { requestId: 12, actions: keys.map((key) => ({ key })) } })
    expect(automationHold(workingRuns([], [request(['support_access_on'])]))).toBeNull()
    expect(automationHold(workingRuns([], [request(['renew_automation', 'retry_failed'])]))).toEqual({
      turnOn: HOLD_SENTENCE.turnOnReconnecting,
      disconnect: HOLD_SENTENCE.disconnectReconnecting,
    })
    expect(needsLeaveWarning(workingRuns([], [request(['support_access_on'])]))).toBe(true)
  })

  test('a run another tab holds keeps its holds but doesn’t warn on leaving this one', () => {
    const working = workingRuns([], [appRun({ heldBy: 'other-tab' })])
    expect(recordHold(working, 'post-2')).toBe(HOLD_SENTENCE.trash)
    expect(signOutHold(working)).toBe(HOLD_SENTENCE.signOut)
    expect(needsLeaveWarning(working)).toBe(false)
  })
})

describe('by the tab that runs a publish (0295)', () => {
  test('another tab’s holds its record and sign out, and sets no leave warning', () => {
    const working = workingRuns([publish()], [], new Map([['post-1', 'other-tab']]))
    expect(recordHold(working, 'post-1')).toBe(HOLD_SENTENCE.trash)
    expect(signOutHold(working)).toBe(HOLD_SENTENCE.signOut)
    expect(needsLeaveWarning(working)).toBe(false)
  })

  test('no tab’s holds only its record, and says so', () => {
    const working = workingRuns([publish()], [], new Map([['post-1', 'none']]))
    expect(recordHold(working, 'post-1')).toBe(HOLD_SENTENCE.trashNoTab)
    expect(recordHold(working, 'post-9')).toBeNull()
    expect(signOutHold(working)).toBeNull()
    expect(needsLeaveWarning(working)).toBe(false)
  })

  test('no tab’s waiting for Retry still holds its record, since the next load restores it', () => {
    const waiting = publish({ persistedSnapshot: JSON.stringify({ value: 'attestationFailureRecoverable' }) })
    expect(recordHold(workingRuns([waiting], [], new Map([['post-1', 'none']])), 'post-1')).toBe(HOLD_SENTENCE.trashNoTab)
  })

  test('a run that works on the record wins the sentence', () => {
    const working = workingRuns([publish()], [appRun({ subjects: ['post-1'] })], new Map([['post-1', 'none']]))
    expect(recordHold(working, 'post-1')).toBe(HOLD_SENTENCE.trash)
    expect(signOutHold(working)).toBe(HOLD_SENTENCE.signOut)
  })
})
