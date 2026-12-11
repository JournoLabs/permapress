import { useActiveAccount, useIsAutoConnecting } from 'thirdweb/react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { isPremiumStatus, readPremium } from '~/billing/premiumReading'

/**
 * Derived premium flag from billing API subscription status (Stripe webhooks).
 * `loading` stays true until the wallet and billing status have settled, so a
 * reload does not treat “unknown” as “not premium”.
 */
export function usePremiumEntitlement() {
  const { billingEnabled, status, loading, error, token } = useBillingSession()
  const account = useActiveAccount()
  const isAutoConnecting = useIsAutoConnecting()
  const isPremium = isPremiumStatus(status?.status)
  const waitingForWallet =
    billingEnabled && !account && (isAutoConnecting || Boolean(token))
  const waitingForStatus =
    billingEnabled && Boolean(token) && status === null && !error
  return {
    billingEnabled,
    isPremium,
    /** Tells a pending or failed load apart from never Premium; Settings reads this. */
    reading: readPremium(token, status, error),
    subscription: status,
    loading: loading || waitingForWallet || waitingForStatus,
    error,
  }
}
