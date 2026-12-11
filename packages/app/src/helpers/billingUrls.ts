import { isDesktopRuntime } from '~/platform/runtimeEnv'
import { openExternalUrl } from '~/platform/shell'
import { settingsPath, type SettingsTab } from '~/pages/settingsTabs'

/**
 * Stripe return URLs, to the Settings tab that sent the author with `billing` on that route
 * (0286). Desktop uses hash routing (`#/settings/premium?...`); web uses path routing
 * (`/settings/premium?...`). Packaged Electron may use `file:` — prefer
 * `VITE_BILLING_ENABLED=1` with `VITE_BILLING_API_BASE_URL=https://app.permapress.xyz` so
 * requests hit the Vercel proxy, and open Checkout in the system browser via `openStripeUrl`
 * so success URLs remain https.
 */
export function billingSettingsUrl(tab: SettingsTab, extraParams?: Record<string, string>): string {
  const path = settingsPath(tab, extraParams)
  if (isDesktopRuntime()) {
    return `${window.location.origin}${window.location.pathname}#${path}`
  }
  return `${window.location.origin}${path}`
}

/**
 * Opens Stripe-hosted pages. Electron opens the system browser so Checkout is not trapped in a
 * `file:` or embedded webview; the user returns to the app after paying.
 */
export function openStripeUrl(url: string): void {
  if (isDesktopRuntime()) void openExternalUrl(url)
  else window.location.assign(url)
}
