import { getClient } from '@seedprotocol/sdk'
import { useEffect, useRef, useState } from 'react'
import { useEasSyncProcessesState } from '@seedprotocol/react'

let inFlight: Promise<void> | null = null
let lastStartedAt = 0

/**
 * Pull the owned and watched addresses' attestations from EAS into the local DB. `useItems` picks
 * the new rows up through `EAS_SEED_DATA_SYNCED_TO_DB_EVENT`.
 *
 * The SDK only syncs on its own when the wallet's addresses change, so a version sealed somewhere
 * else (an Auto-publish run on the server, another Seed client) stays invisible until a reload
 * unless something asks. Calls while a sync is running share it; `minIntervalMs` drops calls that
 * come too soon after the last one started.
 */
export function requestEasSync({ minIntervalMs = 0 }: { minIntervalMs?: number } = {}): Promise<void> {
  if (inFlight) return inFlight
  if (Date.now() - lastStartedAt < minIntervalMs) return Promise.resolve()
  let client: ReturnType<typeof getClient>
  try {
    client = getClient()
    if (!client.isInitialized()) return Promise.resolve()
  } catch {
    return Promise.resolve()
  }
  lastStartedAt = Date.now()
  inFlight = client
    .syncFromEas()
    .catch((err) => console.warn('EAS sync failed', err))
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

/**
 * True while any EAS sync is running, including the one the SDK starts when addresses change, and
 * for {@link SYNC_SETTLE_MS} after it ends: `useItems` refetches on the synced event, so the rows land
 * a beat after the sync record flips. Without the grace an empty list flashes in between.
 */
export function useEasSyncInProgress(): boolean {
  const { records } = useEasSyncProcessesState()
  // `undefined` is the live query's first tick: nothing is known yet, so treat it as still checking.
  // A sync interrupted by a reload stays `in_progress` in the table forever; don't let it pin the
  // list on "Checking…".
  const since = Date.now() - STALE_SYNC_MS
  const running =
    records === undefined || records.some((r) => r.status === 'in_progress' && r.startedAt > since)

  const [settling, setSettling] = useState(false)
  const wasRunning = useRef(running)
  useEffect(() => {
    if (wasRunning.current && !running) {
      setSettling(true)
      const id = setTimeout(() => setSettling(false), SYNC_SETTLE_MS)
      wasRunning.current = running
      return () => clearTimeout(id)
    }
    wasRunning.current = running
  }, [running])

  return running || settling
}

const SYNC_SETTLE_MS = 750
const STALE_SYNC_MS = 120_000

const PULL_ON_VIEW_MIN_INTERVAL_MS = 30_000

/**
 * Pull revalidation for a list of records: sync from EAS when the page opens and whenever the tab
 * comes back into view. This is the correctness guarantee; a push such as a sealed Auto-publish run
 * only makes it arrive sooner (AGENTS.md, 0049).
 */
export function useEasPullOnView(): void {
  useEffect(() => {
    const pull = () => {
      if (document.visibilityState === 'visible') {
        void requestEasSync({ minIntervalMs: PULL_ON_VIEW_MIN_INTERVAL_MS })
      }
    }
    pull()
    document.addEventListener('visibilitychange', pull)
    window.addEventListener('focus', pull)
    return () => {
      document.removeEventListener('visibilitychange', pull)
      window.removeEventListener('focus', pull)
    }
  }, [])
}
