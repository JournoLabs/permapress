import { useCallback, useEffect, useRef, useState } from 'react'
import { useWalletSession } from '~/wallet'
import { connectedManagedAddress, loadRevokeSdk } from '~/wallet/seedAccount'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { checkKeyToRemove, fetchKeysToRemove, type KeyToRemove } from '~/helpers/autoPublishApi'
import { useFeature } from '~/helpers/features'
import { removeKeys, revokeFor, type RemovalOutcome } from '~/helpers/keyRemoval'
import { useSupportSession } from '~/support/SupportSessionContext'

export type KeysToRemoveState = {
  keys: KeyToRemove[]
  /** Undefined until the connected managed account resolves; null when none is connected. */
  connectedManaged: string | null | undefined
  busy: boolean
  outcome: RemovalOutcome | null
  remove(): Promise<void>
}

const NO_KEYS: KeyToRemove[] = []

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
  const walletAddress = useWalletSession()?.address ?? null
  const currentOwner = useRef(owner)
  currentOwner.current = owner
  // Each is held with the token it is about, and shown only while that token is the owner's.
  const [held, setHeld] = useState<{ token: string; keys: KeyToRemove[] } | null>(null)
  const [removal, setRemoval] = useState<{ token: string; outcome: RemovalOutcome } | null>(null)
  const keys = held?.token === owner ? held.keys : NO_KEYS
  const outcome = removal?.token === owner ? removal.outcome : null
  const [connectedManaged, setConnectedManaged] = useState<string | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (t: string) => {
    try {
      const keys = await fetchKeysToRemove(t)
      if (t === currentOwner.current) setHeld({ token: t, keys })
    } catch (err) {
      console.warn('fetchKeysToRemove failed', err)
    }
  }, [])

  useEffect(() => {
    if (owner) void load(owner)
  }, [owner, load])

  useEffect(() => {
    setConnectedManaged(undefined)
    if (!owner || keys.length === 0) return
    let live = true
    void (async () => {
      try {
        const managed = await connectedManagedAddress()
        if (live) setConnectedManaged(managed ?? null)
      } catch (err) {
        console.warn('connectedManagedAddress failed', err)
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
    setRemoval(null)
    try {
      const sdk = await loadRevokeSdk()
      const result = await removeKeys(keys, {
        revoke: (k) => revokeFor(k, sdk),
        check: (id) => checkKeyToRemove(owner, id),
      })
      if (owner !== currentOwner.current) return
      setRemoval({ token: owner, outcome: result })
      await load(owner)
    } finally {
      setBusy(false)
    }
  }, [owner, busy, keys, load])

  return { keys, connectedManaged, busy, outcome, remove }
}
