import { useMemo } from 'react'
import { useClientSelector } from '@seedprotocol/react'
import { BaseDb, ClientManagerState, isClientReadySnapshot } from '@seedprotocol/sdk'

type ClientSnapshot = Parameters<Parameters<typeof useClientSelector>[0]>[0]

function selectReady(snapshot: ClientSnapshot): boolean {
  return isClientReadySnapshot(snapshot) && BaseDb.isAppDbReady()
}

/** The raw `initError` (an Error or a string), so the selector returns a stable value. */
function selectInitError(snapshot: ClientSnapshot): Error | string | undefined | null {
  if (snapshot.value !== ClientManagerState.INIT_FAILED) return null
  return snapshot.context.initError
}

/** True when the Seed client is IDLE and the App DB is actually open. */
export function useIsClientReady(): boolean {
  return useClientSelector(selectReady)
}

/**
 * Why the Seed client failed to start, or null. A local database from another chain fails here
 * ("Design: Permapress without a fixed chain", PR D).
 */
export function useClientInitError(): Error | null {
  const raw = useClientSelector(selectInitError)
  return useMemo(() => {
    if (raw === null) return null
    if (raw instanceof Error) return raw
    return new Error(raw == null ? 'Seed client failed to start' : String(raw))
  }, [raw])
}
