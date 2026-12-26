import { useEffect, useMemo, useState } from 'react'
import { getSeedPublishState } from '@seedprotocol/sdk'

export type SeedRevocations = {
  /** Every one of these seeds has been read, whatever the answer. */
  answered: boolean
  /**
   * What local SQLite knows: when a seed was unpublished (unix seconds), or null for one that
   * wasn't. A seed this device hasn't synced, or whose read failed, isn't here.
   */
  known: ReadonlyMap<string, number | null>
}

async function readRevocation(seedUid: string): Promise<number | null | undefined> {
  try {
    const state = await getSeedPublishState({ seedUid })
    if (state.revokedAt != null) return state.revokedAt
    return state.seedAttestationUid ? null : undefined
  } catch {
    return undefined
  }
}

/** Whether each of these seeds was unpublished. A new `revision` reads them again. */
export function useSeedRevocations(seedUids: readonly string[], revision?: unknown): SeedRevocations {
  const key = seedUids.join(',')
  const [read, setRead] = useState<{ key: string; known: SeedRevocations['known'] }>(() => ({ key: '', known: new Map() }))

  useEffect(() => {
    let cancelled = false
    const uids = key ? key.split(',') : []
    void Promise.all(uids.map(readRevocation)).then((answers) => {
      if (cancelled) return
      const known = new Map<string, number | null>()
      answers.forEach((at, i) => {
        if (at !== undefined) known.set(uids[i]!, at)
      })
      setRead({ key, known })
    })
    return () => {
      cancelled = true
    }
  }, [key, revision])

  return useMemo(() => ({ answered: read.key === key, known: read.known }), [key, read])
}

/**
 * When each of these seeds was unpublished (unix seconds), from local SQLite. A seed this
 * device hasn't synced reads as not revoked; the host is the authority and answers 404 (0081).
 */
export function useRevokedSeeds(seedUids: readonly string[]): ReadonlyMap<string, number> {
  const { known } = useSeedRevocations(seedUids)
  return useMemo(() => new Map([...known].filter((row): row is [string, number] => row[1] != null)), [known])
}
