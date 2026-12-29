import { useCallback, useEffect, useState } from 'react'
import { useWalletSession, useWalletStatus } from '~/wallet'
import { managedAddress } from '~/wallet/seedAccount'

export type ClaimAccount =
  | { status: 'reading' | 'signedOut' | 'failed' }
  /** `address` attests this person's records, and so their claim. */
  | { status: 'ready'; address: string }

const TRIES = 3

/** Right after a sign-in the first look can find no managed account. */
async function lookUp(): Promise<string> {
  for (let tries = 1; ; tries += 1) {
    try {
      return await managedAddress()
    } catch (err) {
      if (tries === TRIES) throw err
      await new Promise((done) => setTimeout(done, 700))
    }
  }
}

/** Who is reading the claim page. `again` looks once more after `failed`. */
export function useClaimAccount(): ClaimAccount & { again: () => void } {
  const active = useWalletSession()?.address
  const walletStatus = useWalletStatus()
  const [found, setFound] = useState<{ active: string; account: ClaimAccount } | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!active) return
    let alive = true
    const answer = (account: ClaimAccount) => {
      if (alive) setFound({ active, account })
    }
    lookUp().then(
      (address) => answer({ status: 'ready', address }),
      (err) => {
        console.warn('Reading the managed account failed', err)
        answer({ status: 'failed' })
      },
    )
    return () => {
      alive = false
    }
  }, [active, round])

  const again = useCallback(() => {
    setFound(null)
    setRound((n) => n + 1)
  }, [])

  let account: ClaimAccount
  if (active) account = found?.active === active ? found.account : { status: 'reading' }
  else account = { status: walletStatus === 'signed-out' ? 'signedOut' : 'reading' }
  return { ...account, again }
}
