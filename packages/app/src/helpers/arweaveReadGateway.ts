import { setPreferredArweaveReadBaseUrls } from '@seedprotocol/sdk'
import { isDesktopRuntime } from '~/platform/runtimeEnv'
import { getWalletState, subscribeWallet } from '~/wallet/store'

/** Where Thirdweb keeps the connected wallet's id. Signing out removes it. */
const STORED_WALLET_KEY = 'thirdweb:active-wallet-id'

/**
 * Signed out, with no session to restore. The status alone doesn't say: on a reload it reads
 * signed-out until the connect button mounts and Thirdweb starts to reconnect.
 */
function isSignedOut(): boolean {
  if (getWalletState().status !== 'signed-out') return false
  try {
    return !localStorage.getItem(STORED_WALLET_KEY)
  } catch {
    return true
  }
}

let stopFollowing: (() => void) | null = null

/**
 * Configure reads: Hyper sidecar/proxy first when configured, public HTTP gateway on failure.
 * Called once, by the bootstrap. Our gateway serves an upload as soon as it accepts it; the public
 * gateways 404 until the bundle settles, which is exactly when the author is looking.
 *
 * On web, someone signed out has no upload to wait for, so their reads go to the public gateways
 * alone (0355). A session that may still come back counts as signed in.
 * Desktop reads through its own sidecar either way.
 *
 * The SDK's own `/raw/{id}` reads (e.g. a post's HTML body) get the same Hyper base as their
 * preferred gateway. This runs before the Seed client inits, which leaves the list alone unless
 * its config passes `gateway.preferredReadBaseUrls`.
 */
export function configureArweaveReadGateway(hyperBaseUrl: string | null): void {
  const base = hyperBaseUrl?.replace(/\/$/, '')
  stopFollowing?.()
  stopFollowing = null
  if (!base || isDesktopRuntime()) {
    setPreferredArweaveReadBaseUrls(base ? [base] : [])
    return
  }
  const apply = () =>
    setPreferredArweaveReadBaseUrls(isSignedOut() ? [] : [base])
  apply()
  stopFollowing = subscribeWallet(apply)
}
