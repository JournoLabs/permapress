import { useSyncExternalStore } from 'react'
import Dexie from 'dexie'
import { getClient } from '@seedprotocol/sdk'
import { clearInAppPublishSession } from '@seedprotocol/publish/thirdweb'
import { BETA_JWT_STORAGE_KEY } from '~/helpers/betaAccess'
import { getSeedChainConfig } from '~/helpers/chain'
import { RUNS_DATABASE } from '~/services/runs/runsDatabase'

/**
 * *Start fresh* on the error screen deletes PermaPress's data in this browser without a reload:
 * Seed's `client.resetLocalData()` stops the client here, asks other tabs to close the database,
 * and deletes this chain's `filesDir` from OPFS. Then the in-app wallet session, localStorage
 * (except the beta invite token, so the user isn't sent back to the invite gate) and sessionStorage
 * go, and the app mounts again with a new router, whose Seed gate runs `init` on the empty storage.
 *
 * A tab whose client the reset stopped sees `stopReason: 'reset'` and says so
 * (`LoadingScreen`). When something can't be deleted, usually because another tab didn't let go
 * of the database in time, nothing restarts: the error screen lists what is left and offers
 * Start fresh again.
 */

export type StartFreshState =
  | { phase: 'idle' }
  | { phase: 'deleting' }
  /** Deleted; the app has mounted again and its client hasn't left `stopped` yet. */
  | { phase: 'restarting' }
  | { phase: 'incomplete'; failed: string[] }

/** Console prefix — filter DevTools with `permapress:start-fresh`. */
const LOG_PREFIX = '[permapress:start-fresh]'

/** Where PermaPress mounted ZenFS before files moved to the OPFS root (`ensureSeedFileSystemInit`). */
const LEGACY_MOUNT_NAME = 'seed-fs'

let state: StartFreshState = { phase: 'idle' }
const listeners = new Set<() => void>()

function setState(next: StartFreshState): void {
  state = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getStartFreshState(): StartFreshState {
  return state
}

export function useStartFresh(): StartFreshState {
  return useSyncExternalStore(subscribe, getStartFreshState)
}

let restartApp: (() => void) | null = null

/** What mounts the app again after a reset. Without one (startup failed before the app rendered), the page reloads. */
export function setStartFreshRestart(restart: () => void): void {
  restartApp = restart
}

/** Call once the client has left `stopped` after a restart, so a later reset from another tab is reported. */
export function startFreshRestarted(): void {
  if (state.phase === 'restarting') setState({ phase: 'idle' })
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

async function removeLegacyMount(): Promise<void> {
  if (!navigator.storage?.getDirectory) return
  const root = await navigator.storage.getDirectory()
  try {
    await root.removeEntry(LEGACY_MOUNT_NAME, { recursive: true })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotFoundError') return
    throw err
  }
}

function clearWebStorage(): void {
  const betaToken = localStorage.getItem(BETA_JWT_STORAGE_KEY)
  localStorage.clear()
  if (betaToken) localStorage.setItem(BETA_JWT_STORAGE_KEY, betaToken)
  sessionStorage.clear()
}

/** Deletes PermaPress's data in this browser and mounts the app again, unless something was left behind. */
export async function startFresh(): Promise<void> {
  if (state.phase === 'deleting') return
  setState({ phase: 'deleting' })

  const failed: string[] = []
  try {
    const result = await getClient().resetLocalData({ filesDir: getSeedChainConfig().filesDir })
    failed.push(...result.failed.map(({ path, error }) => `${path}: ${error}`))
  } catch (err) {
    failed.push(`seed: ${message(err)}`)
  }
  const steps: Array<[string, () => Promise<void> | void]> = [
    [`opfs/${LEGACY_MOUNT_NAME}`, removeLegacyMount],
    ['wallet session', clearInAppPublishSession],
    ['runs', () => Dexie.delete(RUNS_DATABASE)],
    ['web storage', clearWebStorage],
  ]
  for (const [name, step] of steps) {
    try {
      await step()
    } catch (err) {
      failed.push(`${name}: ${message(err)}`)
    }
  }

  if (failed.length > 0) {
    console.warn(`${LOG_PREFIX} some browser data could not be deleted`, failed)
    setState({ phase: 'incomplete', failed })
    return
  }
  console.info(`${LOG_PREFIX} deleted PermaPress's data in this browser`)
  if (!restartApp) {
    window.location.reload()
    return
  }
  setState({ phase: 'restarting' })
  restartApp()
}
