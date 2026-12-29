import { useWalletSession, useWalletStatus } from '~/wallet'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { readPremium } from '~/billing/premiumReading'

/**
 * Derived premium flag from billing API subscription status (Stripe webhooks).
 * `loading` stays true until the wallet and billing status have settled, so a
 * reload does not treat “unknown” as “not premium”.
 */
export function usePremiumEntitlement() {
  const { billingEnabled, status, loading, error, token } = useBillingSession()
  const session = useWalletSession()
  const restoring = useWalletStatus() === 'restoring'
  const reading = readPremium(token, status, error)
  const waitingForWallet =
    billingEnabled && !session && (restoring || Boolean(token))
  const waitingForStatus =
    billingEnabled && Boolean(token) && status === null && !error
  return {
    billingEnabled,
    isPremium: reading === 'premium',
    /** Tells a pending or failed load apart from never Premium; Settings reads this. */
    reading,
    subscription: status,
    loading: loading || waitingForWallet || waitingForStatus,
    error,
  }
}
