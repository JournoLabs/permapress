import { useEffect, useState } from 'react'
import { getSeedPublishState } from '@seedprotocol/sdk'

/**
 * When each of these seeds was unpublished (unix seconds), from local SQLite. A seed this
 * device hasn't synced reads as not revoked; the host is the authority and answers 404 (0081).
 */
export function useRevokedSeeds(seedUids: readonly string[]): ReadonlyMap<string, number> {
  const [revoked, setRevoked] = useState<ReadonlyMap<string, number>>(new Map())
  const key = seedUids.join(',')

  useEffect(() => {
    if (!key) {
      setRevoked(new Map())
      return
    }
    let cancelled = false
    void Promise.all(
      key.split(',').map(async (seedUid) => {
        try {
          const state = await getSeedPublishState({ seedUid })
          return [seedUid, state.revokedAt] as const
        } catch {
          return [seedUid, null] as const
        }
      }),
    ).then((rows) => {
      if (cancelled) return
      const next = new Map<string, number>()
      for (const [uid, at] of rows) if (at != null) next.set(uid, at)
      setRevoked(next)
    })
    return () => {
      cancelled = true
    }
  }, [key])

  return revoked
}
