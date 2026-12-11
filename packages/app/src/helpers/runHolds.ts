import type { PublishLockHolder, PublishProcessRecord } from '@seedprotocol/publish'
import type { RunView } from '@permapress/runs'
import { isRecoverableAttestationRecord } from '~/components/PublishProcess/publishRunSteps'
import { RUN_KINDS } from '~/helpers/runKinds'

/**
 * A run that is doing something now (0262): a Seed publish in progress and not waiting for Retry,
 * or an app run that is pending or running. A run waiting on the author or an account holds
 * nothing, or it could hold Sign out for as long as nobody answers.
 */
export type WorkingRun = {
  kind: string
  /** The records it works on, by local id. */
  subjects: string[]
  /** It closes the tab's work when it stops: the leave warning reads this. */
  needsTab: boolean
  /** A feed map Turn on, which enrolls this account's automation key. */
  turningOn: boolean
  /** A support request reconnecting automation (0261), which enrolls a new key. */
  reconnecting: boolean
  /**
   * A publish no tab runs, waiting for the next load (0295). It holds only its own record, since
   * the next load restores it there.
   */
  noTab?: boolean
}

/** A support request's input names the actions it runs; reconnecting is one. */
function reconnects(input: unknown): boolean {
  const actions = (input as { actions?: { key?: unknown }[] } | undefined)?.actions
  return Array.isArray(actions) && actions.some((action) => action?.key === 'renew_automation')
}

/** `holders` says which tab runs each Seed publish (0295); a publish missing from it counts as this tab's. */
export function workingRuns(
  records: PublishProcessRecord[],
  appRuns: RunView[],
  holders: ReadonlyMap<string, PublishLockHolder> = new Map(),
): WorkingRun[] {
  const out: WorkingRun[] = []
  for (const record of records) {
    if (record.status !== 'in_progress') continue
    const holder = holders.get(record.seedLocalId) ?? 'here'
    if (holder === 'none') {
      // Even one waiting for Retry: the next load brings it back on this record.
      out.push({ kind: 'publish', subjects: [record.seedLocalId], needsTab: false, turningOn: false, reconnecting: false, noTab: true })
      continue
    }
    if (isRecoverableAttestationRecord(record)) continue
    out.push({
      kind: 'publish',
      subjects: [record.seedLocalId],
      // A publish another tab runs stops with that tab, not this one.
      needsTab: holder === 'here',
      turningOn: false,
      reconnecting: false,
    })
  }
  for (const run of appRuns) {
    if (run.status !== 'pending' && run.status !== 'running') continue
    const intent = (run.input as { intent?: unknown } | undefined)?.intent
    out.push({
      kind: run.kind,
      subjects: run.subjects,
      // A run another tab holds stops with that tab, not this one.
      needsTab: RUN_KINDS[run.kind]?.needs === 'tab' && run.heldBy !== 'other-tab',
      turningOn: run.kind === 'feed-map-close' && intent === 'turnOn',
      reconnecting: run.kind === 'support-request' && reconnects(run.input),
    })
  }
  return out
}

/** What each held control says in its place. */
export const HOLD_SENTENCE = {
  trash: 'Trash is back when this finishes.',
  trashNoTab: 'Trash is back when this publish carries on or stops.',
  signOut: 'You can sign out when this finishes.',
  turnOn: 'Turn on is back when the feed that’s turning on finishes.',
  disconnect: 'Disconnect automation is back when Turn on finishes.',
  turnOnReconnecting: 'Turn on is back when automation finishes reconnecting.',
  disconnectReconnecting: 'Disconnect automation is back when it finishes reconnecting.',
} as const

/** Why the record's own controls are held, or null. */
export function recordHold(working: WorkingRun[], seedLocalId: string | undefined): string | null {
  if (!seedLocalId) return null
  const holding = working.filter((run) => run.subjects.includes(seedLocalId))
  if (holding.length === 0) return null
  // Nothing finishes a publish no tab runs until a load (0295).
  return holding.every((run) => run.noTab) ? HOLD_SENTENCE.trashNoTab : HOLD_SENTENCE.trash
}

/** Signing out stops every publish (`PublishManager.stopAll`) and ends the session runs need. */
export function signOutHold(working: WorkingRun[]): string | null {
  // Signing out stops only this tab's publishes; one no tab runs isn't among them (0295).
  return working.some((run) => !run.noTab) ? HOLD_SENTENCE.signOut : null
}

/** Turn on and Disconnect automation both change this account's automation key. */
export function automationHold(working: WorkingRun[]): { turnOn: string; disconnect: string } | null {
  if (working.some((run) => run.turningOn)) {
    return { turnOn: HOLD_SENTENCE.turnOn, disconnect: HOLD_SENTENCE.disconnect }
  }
  if (working.some((run) => run.reconnecting)) {
    return { turnOn: HOLD_SENTENCE.turnOnReconnecting, disconnect: HOLD_SENTENCE.disconnectReconnecting }
  }
  return null
}

/** The browser's leave warning is set only while a run would stop with the tab. */
export function needsLeaveWarning(working: WorkingRun[]): boolean {
  return working.some((run) => run.needsTab)
}
