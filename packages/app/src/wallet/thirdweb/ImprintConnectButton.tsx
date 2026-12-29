import { FC, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import {
  ConnectButton as ConnectButtonThirdweb,
  lightTheme,
  useActiveAccount,
  useActiveWallet,
  useActiveWalletConnectionStatus,
  useConnectModal,
  useIsAutoConnecting,
} from 'thirdweb/react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { getAppChain } from '~/wallet/thirdweb/appChain'
import { twinDetailsModal } from '~/twin'
import type { Account, Wallet } from 'thirdweb/wallets'
import { client as seedClient } from '@seedprotocol/sdk'
import { PublishManager } from '@seedprotocol/publish'
import {
  disconnectPublishWallet,
  getClient,
  getConnectedManagedAccountAddress,
  getManagedAccountWallet,
  getModularAccountWallet,
  getSmartWalletAddressForAdmin,
  getWalletsForConnectButton,
  markPublishWalletConnected,
  usePublishConfig,
} from '@seedprotocol/publish/thirdweb'
import {
  clearBillingSessionAfterWalletDisconnect,
  readUserChoseDisconnect,
  syncInAppWalletAuthToken,
} from '~/helpers/syncInAppWalletAuthToken'
import { syncOwnedAddressesToSeed } from '~/wallet/thirdweb/syncOwnedAddressesToSeed'
import { createWalletSync } from '~/wallet/thirdweb/walletSync'
import { shortenHex, TOKEN_HEX } from '@permapress/imprint'
import { Popover, PopoverAnchor, PopoverContent } from '~/components/ui/popover'
import { useSignOutHold } from '~/hooks/useRunHold'
import { SIGN_IN_TITLE } from '~/wallet/store'
import { chromePillBase, connectPillStyle, SignInLabel, WhySeed } from '~/wallet/WalletButton'

/** Connected — quiet paper pill + status dot. */
const connectedPillStyle: CSSProperties = {
  ...chromePillBase,
  border: '1px solid var(--line)',
  background: 'var(--paper)',
  fontWeight: 400,
  color: 'var(--ink-2)',
}

// Thirdweb's theme takes colour strings, not CSS variables.
const imprintTheme = lightTheme({
  colors: {
    primaryButtonBg: TOKEN_HEX.press,
    primaryButtonText: TOKEN_HEX.paper,
    secondaryButtonBg: TOKEN_HEX.paper,
    secondaryButtonHoverBg: TOKEN_HEX.wash,
    secondaryButtonText: TOKEN_HEX.ink,
    connectedButtonBg: TOKEN_HEX.paper,
    connectedButtonBgHover: TOKEN_HEX.wash,
    borderColor: TOKEN_HEX.line,
    separatorLine: TOKEN_HEX.rule,
    primaryText: TOKEN_HEX.ink,
    secondaryText: TOKEN_HEX['ink-2'],
    modalBg: TOKEN_HEX.paper,
    tertiaryBg: TOKEN_HEX.wash,
    accentButtonBg: TOKEN_HEX.press,
    accentButtonText: TOKEN_HEX.paper,
    accentText: TOKEN_HEX.ink,
    success: TOKEN_HEX.ok,
  },
})

// Shared Thirdweb client ID across Seed Protocol apps — brand the modal / wallet
// prompts as Seed Protocol so the identity surface matches everywhere.
function seedProtocolAppMetadata() {
  const logoUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/branches.png` : '/branches.png'
  return { name: 'Seed Protocol', url: 'https://seedprotocol.io', logoUrl }
}

/** Disconnect flag cleared and billing resumed: what a deliberate sign-in means (0195). */
function afterDeliberateConnect(resumeSessionOnConnect: () => void): void {
  markPublishWalletConnected()
  resumeSessionOnConnect()
}

/**
 * Opens the same sign-in modal as Connect, for `signIn` from `~/wallet`: Start's *Sign in* row and
 * Publish while signed out (0195). Resolves false when the author closes the modal. Seed sync stays
 * in `ImprintConnectButton`'s connection effect, which is mounted in the top bar.
 */
export function useImprintSignIn(): (title: string) => Promise<boolean> {
  const { connect } = useConnectModal()
  const { resumeSessionOnConnect } = useBillingSession()

  return useCallback(
    async (title) => {
      try {
        await connect({
          client: getClient(),
          wallets: getWalletsForConnectButton(),
          chain: getAppChain(),
          chains: [getAppChain()],
          theme: imprintTheme,
          appMetadata: seedProtocolAppMetadata(),
          title,
          titleIcon: '/branches.png',
          size: 'compact',
        })
        afterDeliberateConnect(resumeSessionOnConnect)
        return true
      } catch {
        // Closed without signing in.
        return false
      }
    },
    [connect, resumeSessionOnConnect],
  )
}

function waitUntilSeedInitialized(): Promise<void> {
  if (seedClient.isInitialized()) return Promise.resolve()
  return new Promise((resolve) => {
    seedClient.onReady(() => resolve())
  })
}

/** The connected wallet's ManagedAccount. Asked twice: right after a connect the first can find none. */
async function findManagedAddress(wallet: Wallet, account: Account): Promise<string | undefined> {
  syncInAppWalletAuthToken()
  const adminAddress = wallet.getAdminAccount?.()?.address ?? account.address
  const tryManaged = async () => {
    try {
      return await getConnectedManagedAccountAddress(getAppChain())
    } catch {
      try {
        return await getSmartWalletAddressForAdmin(adminAddress)
      } catch {
        return undefined
      }
    }
  }
  const found = await tryManaged()
  if (found) return found
  await new Promise<void>((r) => queueMicrotask(() => r()))
  return tryManaged()
}

const ConnectedWalletPill: FC<{ address: string }> = ({ address }) => (
  <span
    className="imprint-connect imprint-connect--linked"
    data-test="connected-wallet-details"
    style={connectedPillStyle}
  >
    <span
      aria-hidden="true"
      className="imprint-connect__dot"
      style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: 'var(--ok)',
        flex: '0 0 auto',
      }}
    />
    <span className="imprint-connect__addr">{shortenHex(address)}</span>
  </span>
)

/** Ends the app's session for a wallet that has been disconnected. */
export function endSession(): Promise<void> {
  // Sets the disconnect flag and removes both in-app token keys before its first await.
  const disconnected = disconnectPublishWallet()
  clearBillingSessionAfterWalletDisconnect()
  PublishManager.stopAll()
  return disconnected.catch((err) => {
    console.warn('[ImprintConnectButton] Failed to clear seed client addresses:', err)
  })
}

/**
 * Imprint-styled wallet control for app chrome.
 * Uses Thirdweb's ConnectButton for modals; registers the session with `@seedprotocol/publish`.
 * Host styling stays in PermaPress — not in the shared publish package.
 *
 * `endRef` holds what ends the session while the button is mounted, for `signOut` from `~/wallet`.
 */
const ImprintConnectButton: FC<{ endRef: RefObject<(() => Promise<void>) | null> }> = ({ endRef }) => {
  const config = usePublishConfig()
  const wallet = useActiveWallet()
  const activeAccount = useActiveAccount()
  const connectionStatus = useActiveWalletConnectionStatus()
  const isAutoConnecting = useIsAutoConnecting()
  const { resumeSessionOnConnect } = useBillingSession()
  const prevIsAutoConnecting = useRef(false)
  const reloadAutoConnectRetried = useRef(false)
  // One for the life of the button: it knows which sync is the latest.
  const [walletSync] = useState(() =>
    createWalletSync({
      waitUntilReady: waitUntilSeedInitialized,
      findManagedAddress,
      stopPublishes: () => PublishManager.stopAll(),
      register: syncOwnedAddressesToSeed,
    }),
  )
  // Signing out stops every run, so while one works the pill says so instead of opening (0262).
  const signOutHold = useSignOutHold()
  const held = Boolean(signOutHold && activeAccount)
  const [holdOpen, setHoldOpen] = useState(false)
  useEffect(() => {
    if (!held) setHoldOpen(false)
  }, [held])
  // Thirdweb AutoConnect ignores the session disconnect flag; gate it explicitly.
  const [autoConnectEnabled, setAutoConnectEnabled] = useState(() => !readUserChoseDisconnect())

  useEffect(() => {
    if (typeof window === 'undefined') return
    const prev = prevIsAutoConnecting.current
    prevIsAutoConnecting.current = isAutoConnecting

    let navType: string | undefined
    try {
      navType = (
        performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      )?.type
    } catch {
      navType = undefined
    }
    if (navType !== 'reload') return

    if (readUserChoseDisconnect()) return

    if (!prev || isAutoConnecting || connectionStatus !== 'disconnected') return
    if (reloadAutoConnectRetried.current) return
    reloadAutoConnectRetried.current = true

    void (config.useModularExecutor ? getModularAccountWallet() : getManagedAccountWallet())
      .autoConnect({ client: getClient(), chain: getAppChain() })
      .catch(() => {
        /* no session; Connect UI can still sign in */
      })
  }, [connectionStatus, isAutoConnecting, config.useModularExecutor])

  useEffect(() => {
    if (isAutoConnecting) return
    if (connectionStatus !== 'connected') {
      walletSync.disconnected()
      return
    }
    if (!wallet) return
    void walletSync.sync(wallet, { managed: Boolean(config.useModularExecutor) })
  }, [wallet, activeAccount?.address, connectionStatus, isAutoConnecting, walletSync, config])

  const handleDisconnect = useCallback(() => {
    const ended = endSession()
    setAutoConnectEnabled(false)
    walletSync.disconnected()
    return ended
  }, [walletSync])

  useLayoutEffect(() => {
    endRef.current = handleDisconnect
    return () => {
      endRef.current = null
    }
  }, [endRef, handleDisconnect])

  const handleConnect = async (activeWallet: Wallet) => {
    const account = activeWallet.getAccount()
    if (!account) return
    setAutoConnectEnabled(true)
    afterDeliberateConnect(resumeSessionOnConnect)
    await walletSync.sync(activeWallet, { managed: Boolean(config.useModularExecutor) })
  }

  return (
    <span className="inline-flex items-center gap-1">
    <Popover open={held && holdOpen} onOpenChange={setHoldOpen}>
      <PopoverAnchor asChild>
        {/* thirdweb's details modal holds Sign out and can't be disabled from outside, so the click
            stops here. The button stays mounted: it owns auto-connect. */}
        <span
          className="inline-flex"
          onClickCapture={
            held
              ? (event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setHoldOpen(true)
                }
              : undefined
          }
        >
          <ConnectButtonThirdweb
            client={getClient()}
            wallets={getWalletsForConnectButton()}
            autoConnect={autoConnectEnabled}
            chain={getAppChain()}
            chains={[getAppChain()]}
            detailsModal={twinDetailsModal}
            onConnect={handleConnect}
            onDisconnect={() => void handleDisconnect()}
            theme={imprintTheme}
            appMetadata={seedProtocolAppMetadata()}
            connectModal={{
              title: SIGN_IN_TITLE,
              titleIcon: '/branches.png',
            }}
            connectButton={{
              label: <SignInLabel />,
              className: 'imprint-connect',
              style: connectPillStyle,
            }}
            detailsButton={{
              className: 'imprint-connect imprint-connect--linked',
              style: connectedPillStyle,
              render: () =>
                activeAccount?.address ? (
                  <ConnectedWalletPill address={activeAccount.address} />
                ) : (
                  <span className="imprint-connect" style={connectPillStyle}>
                    <SignInLabel />
                  </span>
                ),
            }}
          />
        </span>
      </PopoverAnchor>
      <PopoverContent align="end" className="w-auto max-w-64 rounded-none p-3 text-[12.5px] text-ink-2">
        {signOutHold}
      </PopoverContent>
    </Popover>
    {/* Signed in, the question has been answered (0297). */}
    {!activeAccount && !isAutoConnecting ? <WhySeed /> : null}
    </span>
  )
}

export default ImprintConnectButton
