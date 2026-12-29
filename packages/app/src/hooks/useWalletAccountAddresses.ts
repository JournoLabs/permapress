import { useEffect, useMemo, useState } from 'react'
import { getPublishConfig } from '@seedprotocol/publish'
import { useWalletSession } from '~/wallet'
import {
  isSmartWalletDeployed,
  readManagedAccountAdminStatus,
  smartWalletAddressFor,
} from '~/wallet/seedAccount'

type WalletAccountAddressesState = {
  /** Factory admin / personal EOA (same as execution for a plain wallet). */
  adminAddress: string | null
  /** Account that executes on-chain actions (smart/modular when applicable). */
  executionAddress: string | null
  /** True when admin and execution addresses differ (smart / modular wallet). */
  accountsDiverged: boolean
  smartAccountAddress: string | null
  smartAccountDeployed: boolean | null
  moduleContractAddress: string | null
  walletIsAccountAdmin: boolean | null
  accountAdminStatusLoading: boolean
  accountAdminStatusError: string | null
  factoryConfigured: boolean
  loading: boolean
  error: string | null
}

export function useWalletAccountAddresses(): WalletAccountAddressesState {
  const session = useWalletSession()
  const adminAddress = session?.adminAddress ?? null
  const executionAddress = session?.address ?? null
  const accountsDiverged = Boolean(
    adminAddress &&
      executionAddress &&
      adminAddress.toLowerCase() !== executionAddress.toLowerCase(),
  )

  // The factory Seed resolved for the publish chain (built in on OP Sepolia, env elsewhere).
  const factoryConfigured = useMemo(() => {
    try {
      return Boolean(getPublishConfig().thirdwebAccountFactoryAddress)
    } catch {
      return false
    }
  }, [])

  const moduleContractAddress = useMemo(() => {
    const v = (import.meta.env.VITE_MODULAR_ACCOUNT_MODULE_CONTRACT as string | undefined)?.trim()
    return v && v.startsWith('0x') ? v : null
  }, [])

  const [smartAccountAddress, setSmartAccountAddress] = useState<string | null>(null)
  const [smartAccountDeployed, setSmartAccountDeployed] = useState<boolean | null>(null)
  const [walletIsAccountAdmin, setWalletIsAccountAdmin] = useState<boolean | null>(null)
  const [accountAdminStatusLoading, setAccountAdminStatusLoading] = useState(false)
  const [accountAdminStatusError, setAccountAdminStatusError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!adminAddress || !factoryConfigured) {
      setSmartAccountAddress(null)
      setSmartAccountDeployed(null)
      setError(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    void (async () => {
      try {
        const smart = await smartWalletAddressFor(adminAddress)
        if (cancelled) return
        setSmartAccountAddress(smart)
        const deployed = await isSmartWalletDeployed(smart)
        if (cancelled) return
        setSmartAccountDeployed(deployed)
      } catch (err) {
        if (!cancelled) {
          setSmartAccountAddress(null)
          setSmartAccountDeployed(null)
          setError(err instanceof Error ? err.message : 'Failed to resolve addresses')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [adminAddress, factoryConfigured])

  useEffect(() => {
    if (!executionAddress || !smartAccountAddress) {
      setWalletIsAccountAdmin(null)
      setAccountAdminStatusError(null)
      setAccountAdminStatusLoading(false)
      return
    }

    let cancelled = false
    setAccountAdminStatusLoading(true)
    setAccountAdminStatusError(null)

    void (async () => {
      try {
        const status = await readManagedAccountAdminStatus(
          smartAccountAddress,
          adminAddress ?? executionAddress,
        )
        if (cancelled) return
        setWalletIsAccountAdmin(status.admin)
      } catch (err) {
        if (cancelled) return
        setWalletIsAccountAdmin(null)
        setAccountAdminStatusError(
          err instanceof Error ? err.message : 'Failed to read the publishing account admins',
        )
      } finally {
        if (!cancelled) setAccountAdminStatusLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [adminAddress, executionAddress, smartAccountAddress])

  return {
    adminAddress,
    executionAddress,
    accountsDiverged,
    smartAccountAddress,
    smartAccountDeployed,
    moduleContractAddress,
    walletIsAccountAdmin,
    accountAdminStatusLoading,
    accountAdminStatusError,
    factoryConfigured,
    loading,
    error,
  }
}
