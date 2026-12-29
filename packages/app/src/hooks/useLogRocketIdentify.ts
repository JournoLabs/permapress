import { useEffect, useRef } from 'react'
import { useWalletSession } from '~/wallet'
import { identifyLogRocketUser, isLogRocketEnabled } from '~/helpers/logRocket'

/** Tag LogRocket sessions with the connected wallet address when staging recording is on. */
export function useLogRocketIdentify(): void {
  const session = useWalletSession()
  const lastUid = useRef<string | null>(null)

  useEffect(() => {
    if (!isLogRocketEnabled()) return
    const address = session?.address?.trim()
    if (!address) {
      lastUid.current = null
      return
    }
    const uid = address.toLowerCase()
    if (lastUid.current === uid) return
    lastUid.current = uid
    void identifyLogRocketUser(uid, { address })
  }, [session?.address])
}
