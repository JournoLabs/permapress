import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  clearBetaToken,
  fetchBetaStatus,
  isBetaGateEnabled,
  readBetaToken,
  redeemBetaInvite,
  writeBetaToken,
} from '~/helpers/betaAccess'

export type BetaAccessValue = {
  gateEnabled: boolean
  /** True once status confirms the stored token, or gate is off. */
  unlocked: boolean
  /** Initial status check in flight. */
  checking: boolean
  /** The last check of the stored token got no answer. The token is kept, and the app stays shut. */
  unchecked: boolean
  error: string | null
  redeem: (code: string) => Promise<boolean>
  /** Checks the stored token again. */
  checkAgain: () => void
}

const unlockedPassthrough: BetaAccessValue = {
  gateEnabled: false,
  unlocked: true,
  checking: false,
  unchecked: false,
  error: null,
  redeem: async () => true,
  checkAgain: () => {},
}

const BetaAccessContext = createContext<BetaAccessValue>(unlockedPassthrough)

export function BetaAccessProvider({ children }: { children: ReactNode }) {
  const gateEnabled = useMemo(() => isBetaGateEnabled(), [])

  const [unlocked, setUnlocked] = useState(!gateEnabled)
  const [checking, setChecking] = useState(gateEnabled)
  const [unchecked, setUnchecked] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // gateEnabled is fixed for the page; with the gate off the initial state is final.
  useEffect(() => {
    if (!gateEnabled) return

    let cancelled = false
    const run = async () => {
      setChecking(true)
      setError(null)
      const existing = readBetaToken()
      if (!existing) {
        if (!cancelled) {
          setUnlocked(false)
          setUnchecked(false)
          setChecking(false)
        }
        return
      }
      let accepted: boolean | null
      try {
        accepted = await fetchBetaStatus(existing)
      } catch (err) {
        console.warn('Invite check failed', err)
        accepted = null
      }
      if (cancelled) return
      // An invite code works once, so only a refusal may delete the token it gave.
      if (accepted === false) {
        clearBetaToken()
        setError('Invite session is no longer valid.')
      }
      setUnlocked(accepted === true)
      setUnchecked(accepted === null)
      setChecking(false)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [gateEnabled, attempt])

  const checkAgain = useCallback(() => setAttempt((n) => n + 1), [])

  const redeem = useCallback(
    async (code: string): Promise<boolean> => {
      if (!gateEnabled) return true
      const trimmed = code.trim()
      if (!trimmed) {
        setError('Enter your invite code.')
        return false
      }
      setError(null)
      try {
        const { token: next } = await redeemBetaInvite(trimmed)
        writeBetaToken(next)
        setUnlocked(true)
        setUnchecked(false)
        setChecking(false)
        return true
      } catch (err) {
        setUnlocked(false)
        setError(err instanceof Error ? err.message : 'That invite code did not work.')
        return false
      }
    },
    [gateEnabled],
  )

  const value = useMemo(
    (): BetaAccessValue => ({
      gateEnabled,
      unlocked,
      checking,
      unchecked,
      error,
      redeem,
      checkAgain,
    }),
    [gateEnabled, unlocked, checking, unchecked, error, redeem, checkAgain],
  )

  return <BetaAccessContext.Provider value={value}>{children}</BetaAccessContext.Provider>
}

export function useBetaAccess(): BetaAccessValue {
  return useContext(BetaAccessContext)
}
