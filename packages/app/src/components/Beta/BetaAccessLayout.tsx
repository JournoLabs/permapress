import { type FC, useEffect, useState } from 'react'
import { Outlet, useSearchParams } from 'react-router'
import { useBetaAccess } from '~/beta/BetaAccessContext'
import BetaInviteGate, { BetaInviteUnchecked } from '~/components/Beta/BetaInviteGate'
import LoadingScreen from '~/components/LoadingScreen'

/**
 * When the beta gate is enabled, block SeedGateLayout until unlock.
 * When disabled (or desktop), pass through immediately.
 */
const BetaAccessLayout: FC = () => {
  const { gateEnabled, unlocked, checking, unchecked, error, redeem, checkAgain } = useBetaAccess()
  const [searchParams, setSearchParams] = useSearchParams()
  const [autoRedeeming, setAutoRedeeming] = useState(false)

  useEffect(() => {
    // A kept token may still be good, so an invite link waits until it has been checked.
    if (!gateEnabled || unlocked || checking || unchecked) return
    const invite = searchParams.get('invite')?.trim()
    if (!invite) return

    let cancelled = false
    setAutoRedeeming(true)
    void (async () => {
      await redeem(invite)
      if (cancelled) return
      const next = new URLSearchParams(searchParams)
      next.delete('invite')
      setSearchParams(next, { replace: true })
      setAutoRedeeming(false)
    })()

    return () => {
      cancelled = true
    }
  }, [gateEnabled, unlocked, checking, unchecked, searchParams, setSearchParams, redeem])

  if (!gateEnabled) {
    return <Outlet />
  }

  // Ahead of the loading screen: the gate stays while Try again asks.
  if (unchecked) {
    return <BetaInviteUnchecked checking={checking} onTryAgain={checkAgain} />
  }

  if (checking || autoRedeeming) {
    return <LoadingScreen />
  }

  if (!unlocked) {
    return <BetaInviteGate error={error} onRedeem={redeem} />
  }

  return <Outlet />
}

export default BetaAccessLayout
