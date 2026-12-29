import { useEffect, useState } from 'react'
import { estimatePublishCost } from '@seedprotocol/publish'
import { formatPublishCostUsd, isPublishCovered, isVisiblePublishCostUsd, youPayUsd } from '~/helpers/publishCost'
import { getHostMarketRates, withExtraTransactions } from '~/helpers/publishMarketRates'

export type ClaimWork = {
  /** Asks and Claims to record. */
  attestations: number
  revocations?: number
  /** A new identity, with its name only. */
  newIdentity?: boolean
}

/** What signing costs (0348): the estimate, Covered, or nothing to say. Never who covers it. */
export async function claimCost({ attestations, revocations = 0, newIdentity }: ClaimWork, what: string): Promise<string | null> {
  const seeds = newIdentity ? 1 : 0
  const rates = await getHostMarketRates()
  const oneTransaction = await estimatePublishCost(null as never, {
    rates,
    // With the work given, the item isn't read.
    work: {
      publishMode: 'patch',
      seedCount: seeds,
      newSeedCount: seeds,
      newVersionCount: seeds,
      attestationCount: attestations + seeds,
      revocationCount: revocations,
      uploadCount: 0,
      uploadBytes: 0,
    },
  })
  // The new identity's publish, each Ask or Claim and each revocation is sent on its own.
  const estimate = withExtraTransactions(oneTransaction, seeds + attestations + revocations - 1, rates)
  if (isPublishCovered(estimate)) return 'Covered.'
  const youPay = youPayUsd(estimate)
  return isVisiblePublishCostUsd(youPay) ? `About ${formatPublishCostUsd(youPay)} to ${what}.` : null
}

/** `what` finishes *About $0.01 to …*. Null until priced, and on a chain with no price (0131). */
export function useClaimCost({ attestations, revocations, newIdentity }: ClaimWork, what: string): string | null {
  const [line, setLine] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    claimCost({ attestations, revocations, newIdentity }, what)
      .catch(() => null)
      .then((next) => {
        if (alive) setLine(next)
      })
    return () => {
      alive = false
    }
  }, [attestations, revocations, newIdentity, what])
  return line
}
