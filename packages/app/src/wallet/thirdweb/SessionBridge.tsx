import { useLayoutEffect, useMemo, type FC } from 'react'
import {
  useActiveAccount,
  useActiveWallet,
  useActiveWalletChain,
  useActiveWalletConnectionStatus,
  useIsAutoConnecting,
} from 'thirdweb/react'
import { getAdminAccount, toPublishWallet } from '~/wallet/thirdweb/walletAdminAccount'
import { resetWalletState, setWalletState } from '~/wallet/store'
import type { WalletSession, WalletStatus } from '~/wallet/types'

export function walletStatusFrom({
  connection,
  autoConnecting,
  hasAccount,
}: {
  connection: 'unknown' | 'connecting' | 'connected' | 'disconnected'
  autoConnecting: boolean
  hasAccount: boolean
}): WalletStatus {
  if (hasAccount) return 'signed-in'
  if (autoConnecting) return 'restoring'
  return connection === 'connecting' ? 'connecting' : 'signed-out'
}

/**
 * Copies Thirdweb's connection into the wallet store. Mounted once, inside `ThirdwebProvider`.
 * `restoreAhead`: the connect button is about to look for an earlier session.
 */
export const SessionBridge: FC<{ restoreAhead?: boolean }> = ({ restoreAhead = false }) => {
  const account = useActiveAccount()
  const wallet = useActiveWallet()
  const chain = useActiveWalletChain()
  const status = walletStatusFrom({
    connection: useActiveWalletConnectionStatus(),
    autoConnecting: useIsAutoConnecting() || restoreAhead,
    hasAccount: Boolean(account),
  })

  const session = useMemo((): WalletSession | null => {
    if (!account) return null
    return {
      kind: 'seed-account',
      address: account.address,
      adminAddress: getAdminAccount(wallet)?.address ?? account.address,
      managedAddress: null,
      chain: chain ? { id: chain.id, name: chain.name } : null,
      signMessage: (message) => account.signMessage({ message }),
      publishWallet: async (publisherAddress) => toPublishWallet({ account, wallet, publisherAddress }),
    }
  }, [account, wallet, chain])

  // Before the paint, so no page is drawn one state behind Thirdweb.
  useLayoutEffect(() => setWalletState({ status, session }), [status, session])
  useLayoutEffect(() => resetWalletState, [])

  return null
}
