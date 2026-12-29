import { useCallback, useEffect, useState } from 'react'
import { identityName, identityPath, type ListedSeed } from '@permapress/imprint'
import { readStandInClaims, type StandInClaimState } from '~/claim/standInClaims'
import { hostIdentities } from '~/helpers/hostListings'

/** The identity that claimed a stand-in or gave it back. */
export type Claimer = { name: string; wallet: string | null; path: string }

export type StandInClaim = {
  state: StandInClaimState
  claimer: Claimer | null
}

const toClaimer = (seed: ListedSeed): Claimer => ({
  name: identityName(seed.data),
  wallet: seed.attester ?? null,
  path: identityPath(seed),
})

const claimerUid = (state: StandInClaimState): string | null =>
  state.kind === 'claimed' ? state.identityUid : state.kind === 'none' ? (state.givenBack?.identityUid ?? null) : null

async function read(uids: readonly string[]): Promise<Map<string, StandInClaim>> {
  const states = await readStandInClaims(uids)
  const claimers = await hostIdentities([...new Set([...states.values()].flatMap((s) => claimerUid(s) ?? []))])
  return new Map(
    [...states].map(([uid, state]) => {
      const seed = claimers.get(claimerUid(state)?.toLowerCase() ?? '')
      return [uid, { state, claimer: seed ? toClaimer(seed) : null }]
    }),
  )
}

/**
 * Where the claim on each stand-in stands, read from EAS together. A uid is absent until it is
 * read, and `failed` when EAS didn't answer. `refresh` reads one again.
 */
export function useStandInClaims(uids: readonly string[]): {
  claims: ReadonlyMap<string, StandInClaim | 'failed'>
  refresh: (uid: string) => Promise<void>
} {
  const [claims, setClaims] = useState<ReadonlyMap<string, StandInClaim | 'failed'>>(() => new Map())
  const load = useCallback(async (wanted: readonly string[]) => {
    const answer = await read(wanted).catch((err) => {
      console.warn('claim read failed', err)
      return new Map(wanted.map((uid) => [uid, 'failed' as const]))
    })
    setClaims((prev) => new Map<string, StandInClaim | 'failed'>([...prev, ...answer]))
  }, [])
  const key = uids.join(',')
  useEffect(() => {
    if (key) void load(key.split(','))
  }, [key, load])
  const refresh = useCallback((uid: string) => load([uid]), [load])
  return { claims, refresh }
}
