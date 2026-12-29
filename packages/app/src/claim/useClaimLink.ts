import { useCallback, useEffect, useRef, useState } from 'react'
import { identityName, identityPath } from '@permapress/imprint'
import { onClaimKey } from '~/claim/claimKeys'
import { readKeptByline, type KeptByline } from '~/claim/keptByline'
import { readClaimLink, type ClaimLinkState } from '~/claim/standInClaims'
import { hostIdentities } from '~/helpers/hostListings'

export type ClaimedAs = { name: string; path: string }
export type ClaimLinkRead = {
  link: ClaimLinkState
  /** Null when the byline isn't on the host any more, or no publication keeps it. */
  byline: KeptByline | null
  /** The identity the link was used for. */
  claimedAs: ClaimedAs | null
}

const isUid = (value: string) => /^0x[0-9a-f]{64}$/i.test(value)

async function read(askUid: string): Promise<ClaimLinkRead> {
  const link: ClaimLinkState = isUid(askUid) ? await readClaimLink(askUid) : { kind: 'notFound' }
  if (link.kind === 'notFound') return { link, byline: null, claimedAs: null }
  const identityUid = link.kind === 'claimed' ? link.identityUid : null
  const [byline, identities] = await Promise.all([
    readKeptByline(link.standInUid),
    identityUid ? hostIdentities([identityUid]) : null,
  ])
  const seed = identityUid && identities?.get(identityUid.toLowerCase())
  return { link, byline, claimedAs: seed ? { name: identityName(seed.data), path: identityPath(seed) } : null }
}

/**
 * What the link can still do and whose byline it is. Null until read; `refresh` keeps the last
 * answer. `recheck` reads the link alone, and the rest only when what the link can do has changed:
 * it is for asking again every few seconds, and listing the posts reads the whole host.
 */
export function useClaimLink(askUid: string): {
  answer: ClaimLinkRead | 'failed' | null
  refresh: () => Promise<void>
  recheck: () => Promise<void>
} {
  const [answer, setAnswer] = useState<ClaimLinkRead | 'failed' | null>(null)
  const latest = useRef(0)
  const seen = useRef<ClaimLinkState['kind'] | null>(null)
  const checking = useRef(false)
  const refresh = useCallback(async () => {
    const mine = ++latest.current
    const next = await read(askUid).catch((err) => {
      console.warn('Reading the ask failed', err)
      return 'failed' as const
    })
    // A slow read that began earlier must not replace a newer one's answer.
    if (mine !== latest.current) return
    seen.current = next === 'failed' ? null : next.link.kind
    setAnswer(next)
  }, [askUid])
  const recheck = useCallback(async () => {
    if (checking.current) return
    checking.current = true
    try {
      if ((await readClaimLink(askUid)).kind !== seen.current) await refresh()
    } catch (err) {
      console.warn('Reading the ask again failed', err)
    } finally {
      checking.current = false
    }
  }, [askUid, refresh])
  useEffect(() => {
    void refresh()
    return onClaimKey(() => void refresh())
  }, [refresh])
  return { answer, refresh, recheck }
}
