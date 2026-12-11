/**
 * The billing JWT (`sub` = lowercased wallet) the SPA keeps in localStorage. The billing session
 * reads and writes it; an explicit wallet disconnect clears it.
 */
const BILLING_TOKEN_KEY = 'permapress_billing_jwt'

export function readBillingToken(): string | null {
  try {
    return localStorage.getItem(BILLING_TOKEN_KEY)
  } catch {
    return null
  }
}

export function writeBillingToken(token: string): void {
  try {
    localStorage.setItem(BILLING_TOKEN_KEY, token)
  } catch {
    /* private mode / SSR */
  }
}

export function clearBillingToken(): void {
  try {
    localStorage.removeItem(BILLING_TOKEN_KEY)
  } catch {
    /* private mode / SSR */
  }
}
