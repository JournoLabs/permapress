import { useCallback, useEffect, useState } from 'react'
import { identityName, relationUid } from '@permapress/imprint'
import { hostIdentitiesBy } from '~/helpers/hostListings'

export type ClaimIdentity = { uid: string; name: string }
/** `identities` is null when the read failed. */
type Read = { address: string; identities: ClaimIdentity[] | null }

/**
 * The identities a claim by `address` can name: published, attested by that account, and not kept
 * bylines themselves. Read from the network: this device's copy is empty until its first sync after
 * a sign-in, and an empty list here offers someone a second identity. `reading` until the network
 * has answered; `failed` when it didn't.
 */
export function useClaimIdentities(address: string): {
  identities: ClaimIdentity[]
  reading: boolean
  failed: boolean
  again: () => void
} {
  const [read, setRead] = useState<Read | null>(null)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let alive = true
    hostIdentitiesBy(address)
      .then((seeds) =>
        seeds.flatMap((s) => (relationUid(s.data.keptFor) ? [] : [{ uid: s.seedUid, name: identityName(s.data) }])),
      )
      .catch((err) => {
        console.warn('Reading your identities failed', err)
        return null
      })
      .then((identities) => {
        if (alive) setRead({ address, identities })
      })
    return () => {
      alive = false
    }
  }, [address, tries])
  const again = useCallback(() => {
    setRead(null)
    setTries((n) => n + 1)
  }, [])

  const answer = read?.address === address ? read : null
  return {
    identities: answer?.identities ?? [],
    reading: answer === null,
    failed: answer !== null && answer.identities === null,
    again,
  }
}
