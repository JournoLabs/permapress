import { setPreferredArweaveReadBaseUrls } from '@seedprotocol/sdk'

/**
 * Configure reads: Hyper sidecar/proxy first when configured, public HTTP gateway on failure.
 * Called once, by the bootstrap. Our gateway serves an upload as soon as it accepts it; the public
 * gateways 404 until the bundle settles, which is exactly when the author is looking.
 *
 * The SDK's own `/raw/{id}` reads (e.g. a post's HTML body) get the same Hyper base as their
 * preferred gateway. This runs before the Seed client inits, which leaves the list alone unless
 * its config passes `gateway.preferredReadBaseUrls`.
 */
export function configureArweaveReadGateway(hyperBaseUrl: string | null): void {
  const base = hyperBaseUrl?.replace(/\/$/, '')
  setPreferredArweaveReadBaseUrls(base ? [base] : [])
}
