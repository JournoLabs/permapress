import type { FC } from 'react'
import { getPublishConfig } from '@seedprotocol/publish'
import { appChainProfile } from '~/helpers/chain'

/**
 * Where publish uploads go. The twin doesn't run a gateway, so this is often real Arweave. A
 * same-origin base is the dev server's proxy; the twin plugin passes on where it forwards.
 */
function uploadTarget(): string {
  try {
    const url = new URL(getPublishConfig().uploadApiBaseUrl, window.location.origin)
    if (url.origin !== window.location.origin) return url.host
    const proxied = import.meta.env.VITE_TWIN_UPLOAD_PROXY_TARGET
    return proxied ? new URL(proxied).host : url.host
  } catch {
    return 'unknown'
  }
}

/**
 * Always on screen in twin mode, so a twin session can't be mistaken for OP Sepolia — and so
 * nobody publishes thinking the files stay local.
 */
const TwinBanner: FC = () => (
  <div
    role="status"
    className="fixed bottom-3 right-3 z-50 max-w-[calc(100vw-1.5rem)] rounded-full bg-ink px-3 py-1.5 text-[12px] leading-tight text-paper shadow-sm"
  >
    Local twin · chain {appChainProfile.id} · nothing reaches OP Sepolia · uploads go to{' '}
    {uploadTarget()}
  </div>
)

export default TwinBanner
