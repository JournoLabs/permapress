/**
 * Bridge Thirdweb in-app auth tokens between default localStorage keys and the
 * prefixed keys used by `@seedprotocol/publish` (`seedProtocol:inAppPublish:`).
 *
 * Modular ConnectButton writes the fresh session to prefixed storage; bare may be
 * stale. Prefer prefixed when both exist. Copy bare → prefixed only when prefixed
 * is missing (cold-start / refresh recovery).
 *
 * A copy of the package's `syncPublishInAppAuthToken`, which isn't exported
 * ("Change request: let a host with its own connect button register the same publish session" §2). Disconnect goes through the
 * package's `disconnectPublishWallet`, which removes both keys; this copies nothing
 * while its flag is set, as the package's own sync does.
 */
import { clearBillingToken } from '~/billing/billingToken'

const PUBLISH_IN_APP_STORAGE_PREFIX = 'seedProtocol:inAppPublish:'

/**
 * The flag `disconnectPublishWallet` sets and `markPublishWalletConnected` clears. Seed doesn't
 * export its reader, so the app reads the key.
 */
export const USER_DISCONNECTED_SESSION_KEY = 'seedProtocol:publish:userChoseWalletDisconnect'

/** True while the user's explicit disconnect flag is set for this tab session. */
export function readUserChoseDisconnect(): boolean {
  try {
    return sessionStorage.getItem(USER_DISCONNECTED_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

function walletTokenKeys(clientId: string): { bareKey: string; prefixedKey: string } {
  const bareKey = `walletToken-${clientId}`
  return { bareKey, prefixedKey: `${PUBLISH_IN_APP_STORAGE_PREFIX}${bareKey}` }
}

/** Drop the billing JWT after an explicit wallet disconnect. */
export function clearBillingSessionAfterWalletDisconnect(): void {
  if (typeof window === 'undefined') return
  clearBillingToken()
}

export function syncInAppWalletAuthToken(): {
  syncedBareToPrefixed: boolean
  syncedPrefixedToBare: boolean
} {
  const clientId = import.meta.env.VITE_THIRDWEB_CLIENT_ID as string | undefined
  if (!clientId || typeof window === 'undefined') {
    return { syncedBareToPrefixed: false, syncedPrefixedToBare: false }
  }

  try {
    const { bareKey, prefixedKey } = walletTokenKeys(clientId)

    // Explicit disconnect: never resurrect a session from a leftover bare token.
    if (readUserChoseDisconnect()) {
      return { syncedBareToPrefixed: false, syncedPrefixedToBare: false }
    }

    const bare = localStorage.getItem(bareKey)
    const prefixed = localStorage.getItem(prefixedKey)

    let syncedBareToPrefixed = false
    let syncedPrefixedToBare = false

    if (bare && !prefixed) {
      localStorage.setItem(prefixedKey, bare)
      syncedBareToPrefixed = true
    }
    if (prefixed && !bare) {
      localStorage.setItem(bareKey, prefixed)
      syncedPrefixedToBare = true
    }
    if (prefixed && bare && bare !== prefixed) {
      localStorage.setItem(bareKey, prefixed)
      syncedPrefixedToBare = true
    }

    return { syncedBareToPrefixed, syncedPrefixedToBare }
  } catch {
    return { syncedBareToPrefixed: false, syncedPrefixedToBare: false }
  }
}
