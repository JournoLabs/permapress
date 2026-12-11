import { FC, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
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
import { getAppChain } from '~/helpers/chain'
import { twinDetailsModal } from '~/twin'
import type { Wallet } from 'thirdweb/wallets'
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
import { syncOwnedAddressesToSeed } from '~/helpers/syncOwnedAddressesToSeed'
import { shortenHex, TOKEN_HEX } from '@permapress/imprint'
import { Info } from 'lucide-react'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { useSignOutHold } from '~/hooks/useRunHold'

const chromePillBase: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  padding: '6px 14px',
  borderRadius: 9999,
  fontSize: 12.5,
  fontWeight: 700,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  minWidth: 0,
  height: 'auto',
  lineHeight: 1.2,
  boxShadow: 'none',
}

/** Disconnected — quiet chrome outline (0092). */
const connectPillStyle: CSSProperties = {
  ...chromePillBase,
  border: '1px solid var(--line)',
  background: 'var(--paper)',
  color: 'var(--ink)',
}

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

/** Every sign-in names Seed, because the code email comes from Seed Protocol (0297). */
export const SIGN_IN_TITLE = 'Sign in with Seed'

/** *with Seed* drops under 640px; the ⓘ beside it stays (0297). */
const SignInLabel: FC = () => (
  // One inline span: the pill is a flex row with a gap, which would split two text nodes.
  <span>
    Sign in<span className="imprint-connect__seed"> with Seed</span>
  </span>
)

/** Why the code comes from Seed Protocol. Click, not hover: the top bar is on touch screens too (0297). */
const WhySeed: FC = () => (
  <Popover>
    <PopoverTrigger
      type="button"
      aria-label="Why Seed?"
      className="imprint-why-seed inline-flex size-7 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-wash hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Info aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </PopoverTrigger>
    <PopoverContent align="end" className="w-auto max-w-72 rounded-none p-3 text-[12.5px] leading-snug text-ink-2">
      PermaPress publishes through Seed Protocol, so you sign in with a Seed account, and a sign-in code
      sent by email comes from Seed Protocol. Other apps built on Seed will use the same account.
    </PopoverContent>
  </Popover>
)

/** Disconnect flag cleared and billing resumed: what a deliberate sign-in means (0195). */
function afterDeliberateConnect(resumeSessionOnConnect: () => void): void {
  markPublishWalletConnected()
  resumeSessionOnConnect()
}

/**
 * Opens the same sign-in modal as Connect, from anywhere: Start's *Sign in* row and Publish while
 * signed out (0195). Resolves to the wallet, or `null` when the author closes the modal. Seed sync
 * stays in `ImprintConnectButton`'s connection effect, which is mounted in the top bar.
 */
export function useImprintSignIn() {
  const { connect, isConnecting } = useConnectModal()
  const { resumeSessionOnConnect } = useBillingSession()

  const signIn = useCallback(
    async (title = SIGN_IN_TITLE): Promise<Wallet | null> => {
      try {
        const wallet = await connect({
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
        return wallet
      } catch {
        // Closed without signing in.
        return null
      }
    },
    [connect, resumeSessionOnConnect],
  )

  return { signIn, isConnecting }
}


function waitUntilSeedInitialized(): Promise<void> {
  if (seedClient.isInitialized()) return Promise.resolve()
  return new Promise((resolve) => {
    seedClient.onReady(() => resolve())
  })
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

/**
 * Imprint-styled wallet control for app chrome.
 * Uses Thirdweb's ConnectButton for modals; registers the session with `@seedprotocol/publish`.
 * Host styling stays in PermaPress — not in the shared publish package.
 */
const ImprintConnectButton: FC = () => {
  const config = usePublishConfig()
  const wallet = useActiveWallet()
  const activeAccount = useActiveAccount()
  const connectionStatus = useActiveWalletConnectionStatus()
  const isAutoConnecting = useIsAutoConnecting()
  const { resumeSessionOnConnect } = useBillingSession()
  const prevIsAutoConnecting = useRef(false)
  const reloadAutoConnectRetried = useRef(false)
  // Owned addresses of the wallet last synced to Seed; null until the first sync of a connection.
  const lastSyncedOwnedKey = useRef<string | null>(null)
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

  const syncActiveWalletToSeed = useCallback(
    async (activeWallet: Wallet) => {
      const account = activeWallet.getAccount()
      if (!account) return
      await waitUntilSeedInitialized()
      let managedAddress: string | undefined
      if (config.useModularExecutor) {
        syncInAppWalletAuthToken()
        const adminAddress = activeWallet.getAdminAccount?.()?.address ?? account.address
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
        managedAddress = await tryManaged()
        if (!managedAddress) {
          await new Promise<void>((r) => queueMicrotask(() => r()))
          managedAddress = await tryManaged()
        }
      }
      // Another wallet took over: publishes started for the previous one stop (their rows stay
      // for it to resume). Not on the first sync, where publishes restored from the DB need this
      // wallet, nor on a re-sync of the same wallet, which used to leave publishes in_progress.
      const ownedKey = [account.address, managedAddress]
        .filter((a): a is string => !!a)
        .map((a) => a.toLowerCase())
        .sort()
        .join(',')
      if (lastSyncedOwnedKey.current !== null && lastSyncedOwnedKey.current !== ownedKey) {
        PublishManager.stopAll()
      }
      lastSyncedOwnedKey.current = ownedKey
      try {
        await syncOwnedAddressesToSeed({
          account,
          wallet: activeWallet,
          smartAddress: managedAddress,
        })
      } catch (err) {
        console.warn('[ImprintConnectButton] Failed to set seed client addresses:', err)
        throw err
      }
      // No executor install here: interactive publishing doesn't use the executor, and
      // enrollPublishAutomation installs it when auto-publish is turned on. Installing on
      // connect sent an unprompted transaction every connect (and needed gas on a twin).
    },
    [config],
  )

  useEffect(() => {
    if (isAutoConnecting) return
    if (connectionStatus !== 'connected') {
      lastSyncedOwnedKey.current = null
      return
    }
    if (!wallet) return
    let cancelled = false
    void (async () => {
      try {
        if (cancelled) return
        await syncActiveWalletToSeed(wallet)
      } catch {
        /* logged in syncActiveWalletToSeed */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [wallet, activeAccount?.address, connectionStatus, isAutoConnecting, syncActiveWalletToSeed])

  const handleDisconnect = () => {
    // Sets the disconnect flag and removes both in-app token keys before its first await.
    const disconnected = disconnectPublishWallet()
    setAutoConnectEnabled(false)
    clearBillingSessionAfterWalletDisconnect()
    PublishManager.stopAll()
    lastSyncedOwnedKey.current = null
    void disconnected.catch((err) => {
      console.warn('[ImprintConnectButton] Failed to clear seed client addresses:', err)
    })
  }

  const handleConnect = async (activeWallet: Wallet) => {
    const account = activeWallet.getAccount()
    if (!account) return
    setAutoConnectEnabled(true)
    afterDeliberateConnect(resumeSessionOnConnect)
    try {
      await syncActiveWalletToSeed(activeWallet)
    } catch {
      /* syncActiveWalletToSeed logs */
    }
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
            onDisconnect={handleDisconnect}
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
