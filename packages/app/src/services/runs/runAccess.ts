import type { WalletSession } from '~/wallet'

/**
 * What runs need from React, set by `useRunsHost`. Runs live outside any component, and a token is
 * read from here each time, so one never enters the journal.
 */
export const runAccess: {
  scope: string
  seedReady: boolean
  billingToken: string | null
  /** Stands in for the billing token in support mode. */
  supportToken: string | null
  account: WalletSession | null
  ensureBillingSession: () => Promise<string | null>
} = {
  scope: '',
  seedReady: false,
  billingToken: null,
  supportToken: null,
  account: null,
  ensureBillingSession: async () => null,
}
