import type { BillingStatusResponse } from '~/helpers/billingApi'

/** Stripe statuses that count as Premium. */
export function isPremiumStatus(status: string | undefined): boolean {
  return status === 'active' || status === 'trialing'
}

/**
 * What the billing session says about Premium (G21-02). A status still loading, or one that
 * failed to load, is not "never Premium": only a `none` status from the API is.
 */
export type PremiumReading = 'signed-out' | 'loading' | 'failed' | 'premium' | 'lapsed' | 'never'

export function readPremium(
  token: string | null,
  status: BillingStatusResponse | null,
  error: string | null,
): PremiumReading {
  if (!token) return 'signed-out'
  if (status) {
    if (isPremiumStatus(status.status)) return 'premium'
    return status.status === 'none' ? 'never' : 'lapsed'
  }
  return error ? 'failed' : 'loading'
}

const STATUS_WORDS: Record<string, string> = {
  active: 'Premium',
  trialing: 'Premium (trial)',
  past_due: 'Payment past due',
  unpaid: 'Payment overdue',
  incomplete: 'Payment not finished',
  incomplete_expired: 'Ended',
  canceled: 'Ended',
  paused: 'Paused',
  none: 'Not subscribed',
}

/** The Settings status line, in words rather than Stripe's status names (G15-11). */
export function premiumStatusLine(
  reading: PremiumReading,
  status: BillingStatusResponse | null,
): string {
  switch (reading) {
    case 'signed-out':
      return 'Not signed in'
    case 'loading':
      return 'Loading…'
    case 'failed':
      return 'Couldn’t load'
    default:
      return (status && STATUS_WORDS[status.status]) ?? 'Not active'
  }
}
