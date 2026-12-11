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
  error: string | null
  redeem: (code: string) => Promise<boolean>
  clearAccess: () => void
}

const unlockedPassthrough: BetaAccessValue = {
  gateEnabled: false,
  unlocked: true,
  checking: false,
  error: null,
  redeem: async () => true,
  clearAccess: () => {},
}

const BetaAccessContext = createContext<BetaAccessValue>(unlockedPassthrough)

export function BetaAccessProvider({ children }: { children: ReactNode }) {
  const gateEnabled = useMemo(() => isBetaGateEnabled(), [])

  const [unlocked, setUnlocked] = useState(!gateEnabled)
  const [checking, setChecking] = useState(gateEnabled)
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
          setChecking(false)
        }
        return
      }
      try {
        await fetchBetaStatus(existing)
        if (!cancelled) {
          setUnlocked(true)
          setChecking(false)
        }
      } catch (err) {
        clearBetaToken()
        if (!cancelled) {
          setUnlocked(false)
          setChecking(false)
          setError(err instanceof Error ? err.message : 'Could not verify invite access.')
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [gateEnabled])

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

  const clearAccess = useCallback(() => {
    clearBetaToken()
    setUnlocked(!gateEnabled)
    setError(null)
  }, [gateEnabled])

  const value = useMemo(
    (): BetaAccessValue => ({
      gateEnabled,
      unlocked,
      checking,
      error,
      redeem,
      clearAccess,
    }),
    [gateEnabled, unlocked, checking, error, redeem, clearAccess],
  )

  return <BetaAccessContext.Provider value={value}>{children}</BetaAccessContext.Provider>
}

export function useBetaAccess(): BetaAccessValue {
  return useContext(BetaAccessContext)
}
