import { useEffect, useRef } from 'react'
import { useActiveWalletConnectionStatus } from 'thirdweb/react'
import { syncInAppWalletAuthToken } from '~/helpers/syncInAppWalletAuthToken'

/** Keep publish-prefixed in-app auth storage in sync after connect. */
export function useSyncInAppAuthTokenOnConnect(): void {
  const status = useActiveWalletConnectionStatus()
  const lastSynced = useRef<string | null>(null)

  useEffect(() => {
    if (status !== 'connected') {
      if (status === 'disconnected') lastSynced.current = null
      return
    }
    if (lastSynced.current === status) return
    lastSynced.current = status
    syncInAppWalletAuthToken()
  }, [status])
}
