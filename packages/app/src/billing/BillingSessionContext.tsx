import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { failureToast } from '~/helpers/toast'
import * as billingApi from '~/helpers/billingApi'
import type { BillingStatusResponse } from '~/helpers/billingApi'
import { ApiError, isBillingEnabled } from '~/helpers/permapressApi'
import { setPublishSession } from '~/helpers/publishPass'
import { decodeJwtPayloadSub, isJwtExpired } from '~/helpers/jwtPayload'
import { readUserChoseDisconnect } from '~/helpers/syncInAppWalletAuthToken'
import { clearBillingToken, readBillingToken, writeBillingToken } from '~/billing/billingToken'
import { useWalletSession } from '~/wallet'
import { createLoginMessage } from '~/wallet/loginMessage'
import { connectedManagedAddress } from '~/wallet/seedAccount'

/**
 * Wallets that have had a subscription in this browser. Survives disconnect (unlike the JWT) so
 * reconnecting one can sign back in without a trip to Settings, while wallets that never
 * subscribed are never asked for a billing signature on connect.
 */
const SUBSCRIBER_WALLETS_KEY = 'permapress_billing_subscriber_wallets'

function readSubscriberWallets(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SUBSCRIBER_WALLETS_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((a): a is string => typeof a === 'string') : []
  } catch {
    return []
  }
}

function isSubscriberWallet(address: string): boolean {
  return readSubscriberWallets().includes(address.toLowerCase())
}

function rememberSubscriberWallet(address: string): void {
  const lower = address.toLowerCase()
  const wallets = readSubscriberWallets()
  if (wallets.includes(lower)) return
  try {
    localStorage.setItem(SUBSCRIBER_WALLETS_KEY, JSON.stringify([...wallets, lower]))
  } catch {
    /* ignore */
  }
}

/** A token is usable when it is this wallet's and not yet expired; anything else is cleared. */
function tokenMatchesWallet(token: string | null, address: string | undefined): boolean {
  if (!token || !address) return false
  if (isJwtExpired(token)) return false
  const sub = decodeJwtPayloadSub(token)
  return sub != null && sub.toLowerCase() === address.toLowerCase()
}

export type BillingSessionValue = {
  billingEnabled: boolean
  token: string | null
  /** The wallet the token was signed for, lowercased; null without a token. */
  sessionAddress: string | null
  /** The connected wallet, lowercased, signed in or not: it outlasts an expired token. */
  walletAddress: string | null
  status: BillingStatusResponse | null
  loading: boolean
  error: string | null
  refreshSession: () => Promise<string | null>
  refreshStatus: () => Promise<void>
  /** Returns JWT after Thirdweb Auth login, or null on failure. */
  ensureSession: () => Promise<string | null>
  /**
   * Call from the Connect button's onConnect. Once the wallet is active, signs back in if it has
   * no billing session and has had a subscription here, so status loads without Settings.
   */
  resumeSessionOnConnect: () => void
}

const noop: BillingSessionValue = {
  billingEnabled: false,
  token: null,
  sessionAddress: null,
  walletAddress: null,
  status: null,
  loading: false,
  error: null,
  refreshSession: async () => null,
  refreshStatus: async () => {},
  ensureSession: async () => null,
  resumeSessionOnConnect: () => {},
}

/** A read of the billing status that has ended, with the token it was made with. */
type StatusAnswer = { token: string; status: BillingStatusResponse | null; error: string | null }

const BillingSessionContext = createContext<BillingSessionValue>(noop)

export function BillingSessionProvider({ children }: { children: ReactNode }) {
  const session = useWalletSession()
  const address = session?.address

  const billingEnabled = useMemo(() => isBillingEnabled(), [])

  const [token, setToken] = useState<string | null>(readBillingToken)
  const currentToken = useRef(token)
  currentToken.current = token
  const [answer, setAnswer] = useState<StatusAnswer | null>(null)
  /** The token whose status is being read. */
  const [readingFor, setReadingFor] = useState<string | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  /** Why a sign-in failed, or the session ended. */
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [resumePending, setResumePending] = useState(false)

  const clearToken = useCallback(() => {
    setToken(null)
    setAnswer(null)
    clearBillingToken()
  }, [])

  // With billing off the provider hands out `noop`, so its state is never read.
  useEffect(() => {
    if (!billingEnabled) return
    if (!address) {
      // Keep the JWT across transient nulls (e.g. Stripe return before AutoConnect).
      // Explicit Thirdweb disconnect clears it so premium cannot reattach to a resurrected wallet.
      if (readUserChoseDisconnect()) {
        clearToken()
        return
      }
      setAnswer(null)
      return
    }
    if (!tokenMatchesWallet(token, address)) clearToken()
  }, [billingEnabled, address, token, clearToken])

  const refreshStatus = useCallback(async () => {
    if (!token || !tokenMatchesWallet(token, address)) {
      setAnswer(null)
      return
    }
    setReadingFor(token)
    setSessionError(null)
    setAnswer((held) => held && { ...held, error: null })
    try {
      const status = await billingApi.fetchBillingStatus(token)
      if (status.status !== 'none' && address) rememberSubscriberWallet(address)
      // An answer for a session that has ended says nothing about the one open now.
      if (token === currentToken.current) setAnswer({ token, status, error: null })
    } catch (e) {
      if (token !== currentToken.current) return
      const message = e instanceof Error ? e.message : String(e)
      if (e instanceof ApiError && e.status === 401) {
        // An expired or rejected session: sign in again rather than retry with it.
        clearToken()
        setSessionError(message)
      } else {
        setAnswer({ token, status: null, error: message })
      }
    } finally {
      setReadingFor((reading) => (reading === token ? null : reading))
    }
  }, [token, address, clearToken])

  useEffect(() => {
    if (!billingEnabled || !address || !token) return
    if (!tokenMatchesWallet(token, address)) return
    void refreshStatus()
  }, [billingEnabled, address, token, refreshStatus])

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (!session) return null
    setSigningIn(true)
    setSessionError(null)
    try {
      const payload = await billingApi.fetchBillingAuthPayload(session.address, session.chain?.id)
      const signature = await session.signMessage(createLoginMessage(payload))
      const newToken = await billingApi.loginBillingSession(payload, signature)
      setToken(newToken)
      writeBillingToken(newToken)
      return newToken
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setSessionError(msg)
      failureToast(msg)
      return null
    } finally {
      setSigningIn(false)
    }
  }, [session])

  const ensureSession = useCallback(async (): Promise<string | null> => {
    if (!address) return null
    if (token && tokenMatchesWallet(token, address)) return token
    return refreshSession()
  }, [address, token, refreshSession])

  // A publish asks for its upload pass outside React, and may do so after the wallet changed (0354).
  const latestEnsureSession = useRef(ensureSession)
  latestEnsureSession.current = ensureSession
  useEffect(() => setPublishSession(() => latestEnsureSession.current()), [])

  // Once per sign-in, tell the API which managed account attests this wallet's records, so
  // PermaPress support can read them by attester (0219). Best effort: nothing waits on it.
  const reportedManagedFor = useRef<string | null>(null)
  useEffect(() => {
    if (!billingEnabled || !token || !tokenMatchesWallet(token, address)) return
    if (reportedManagedFor.current === token) return
    reportedManagedFor.current = token
    void (async () => {
      try {
        const managed = await connectedManagedAddress()
        if (managed) await billingApi.reportManagedAccount(token, managed)
      } catch (err) {
        console.warn('reportManagedAccount failed', err)
      }
    })()
  }, [billingEnabled, token, address])

  const resumeSessionOnConnect = useCallback(() => setResumePending(true), [])

  // Runs once the provider sees the connected address, not inside onConnect itself: signing
  // against a stale address would have its fresh token cleared by the wallet-match effect above.
  useEffect(() => {
    if (!resumePending || !billingEnabled || !address) return
    setResumePending(false)
    if (tokenMatchesWallet(token, address)) return
    if (!isSubscriberWallet(address)) return
    void refreshSession()
  }, [resumePending, billingEnabled, address, token, refreshSession])

  const sessionAddress = useMemo(
    () => (token ? decodeJwtPayloadSub(token)?.toLowerCase() ?? null : null),
    [token],
  )

  // Shown only for the token it was read for, while that token's wallet is the connected one.
  const mine =
    answer && answer.token === token && sessionAddress === address?.toLowerCase() ? answer : null
  const status = mine?.status ?? null
  const error = sessionError ?? mine?.error ?? null
  const loading = signingIn || (token !== null && readingFor === token)

  const value = useMemo((): BillingSessionValue => {
    if (!billingEnabled) {
      return noop
    }
    return {
      billingEnabled: true,
      token,
      sessionAddress,
      walletAddress: address?.toLowerCase() ?? null,
      status,
      loading,
      error,
      refreshSession,
      refreshStatus,
      ensureSession,
      resumeSessionOnConnect,
    }
  }, [
    billingEnabled,
    token,
    sessionAddress,
    address,
    status,
    loading,
    error,
    refreshSession,
    refreshStatus,
    ensureSession,
    resumeSessionOnConnect,
  ])

  return <BillingSessionContext.Provider value={value}>{children}</BillingSessionContext.Provider>
}

export function useBillingSession(): BillingSessionValue {
  return useContext(BillingSessionContext)
}
