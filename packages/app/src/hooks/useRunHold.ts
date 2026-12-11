import { useEffect, useSyncExternalStore } from 'react'
import { usePublishProcessesState } from '@seedprotocol/publish'
import { useRuns } from '@permapress/runs/react'
import {
  automationHold,
  needsLeaveWarning,
  recordHold,
  signOutHold,
  workingRuns,
  type WorkingRun,
} from '~/helpers/runHolds'
import { runs } from '~/services/runs/appRuns'
import { usePublishLockHolders, usePublishLockHoldersHost } from '~/hooks/usePublishLockHolders'

/*
 * What's held while a run is live (0262). `useRunHoldsHost` reads the runs once, in `App`; every
 * held control reads the result from here, so a list doesn't watch the runs once per row.
 */

let working: WorkingRun[] = []
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function useWorking(): WorkingRun[] {
  return useSyncExternalStore(subscribe, () => working)
}

/** Hosted once, in `App`: collects the working runs and sets the leave warning while one needs the tab. */
export function useRunHoldsHost(): void {
  const { records } = usePublishProcessesState()
  const appRuns = useRuns(runs)
  usePublishLockHoldersHost(records)
  const holders = usePublishLockHolders()

  useEffect(() => {
    working = workingRuns(records ?? [], appRuns, holders)
    for (const listener of listeners) listener()
  }, [records, appRuns, holders])

  const warn = needsLeaveWarning(useWorking())
  useEffect(() => {
    if (!warn) return
    // The browser writes its own words; the Running card carries the reason.
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [warn])
}

/** Why this record's Move to trash is held, or null. */
export function useRunHold(seedLocalId: string | undefined): string | null {
  return recordHold(useWorking(), seedLocalId)
}

export function useSignOutHold(): string | null {
  return signOutHold(useWorking())
}

export function useAutomationHold(): { turnOn: string; disconnect: string } | null {
  return automationHold(useWorking())
}
