import { useCallback, useEffect, useState } from 'react'
import { useActiveAccount } from 'thirdweb/react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { checkKeyToRemove, fetchKeysToRemove, type KeyToRemove } from '~/helpers/autoPublishApi'
import { getAppChain } from '~/helpers/chain'
import { useFeature } from '~/helpers/features'
import { loadRevokeSdk, removeKeys, revokeFor, type RemovalOutcome } from '~/helpers/keyRemoval'
import { useSupportSession } from '~/support/SupportSessionContext'

export type KeysToRemoveState = {
  keys: KeyToRemove[]
  /** Undefined until the connected managed account resolves; null when none is connected. */
  connectedManaged: string | null | undefined
  busy: boolean
  outcome: RemovalOutcome | null
  remove(): Promise<void>
}

/**
 * The owner's keys to remove (0301), read once per billing session. Never in support mode: the
 * endpoints take the owner's token only, and support can't remove an owner's key.
 */
export function useKeysToRemove(): KeysToRemoveState {
  const on = useFeature('owner-removes-key')
  const { token } = useBillingSession()
  const support = useSupportSession()
  const owner = on && !support.active ? token : null
  // Re-resolve the managed account whenever the connected wallet changes.
  const walletAddress = useActiveAccount()?.address ?? null
  const [keys, setKeys] = useState<KeyToRemove[]>([])
  const [connectedManaged, setConnectedManaged] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<RemovalOutcome | null>(null)

  const load = useCallback(async (t: string) => {
    try {
      setKeys(await fetchKeysToRemove(t))
    } catch (err) {
      console.warn('fetchKeysToRemove failed', err)
    }
  }, [])

  useEffect(() => {
    setKeys([])
    setOutcome(null)
    if (!owner) return
    void load(owner)
  }, [owner, load])

  useEffect(() => {
    setConnectedManaged(undefined)
    if (!owner || keys.length === 0) return
    let live = true
    void (async () => {
      try {
        const { getConnectedManagedAccountAddress } = await import('@seedprotocol/publish/thirdweb')
        const managed = await getConnectedManagedAccountAddress(getAppChain())
        if (live) setConnectedManaged(managed ?? null)
      } catch (err) {
        console.warn('getConnectedManagedAccountAddress failed', err)
        if (live) setConnectedManaged(null)
      }
    })()
    return () => {
      live = false
    }
  }, [owner, keys.length, walletAddress])

  const remove = useCallback(async () => {
    if (!owner || busy) return
    setBusy(true)
    setOutcome(null)
    try {
      const sdk = await loadRevokeSdk()
      const result = await removeKeys(keys, {
        revoke: (k) => revokeFor(k, sdk),
        check: (id) => checkKeyToRemove(owner, id),
      })
      setOutcome(result)
      await load(owner)
    } finally {
      setBusy(false)
    }
  }, [owner, busy, keys, load])

  return { keys, connectedManaged, busy, outcome, remove }
}
