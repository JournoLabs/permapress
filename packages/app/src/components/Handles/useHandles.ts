import { useCallback, useEffect, useMemo, useState } from 'react'
import { useActiveAccount } from 'thirdweb/react'
import type { IItem } from '@seedprotocol/sdk'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { readPremium } from '~/billing/premiumReading'
import { fetchHandles, type HandleSchema, type HandlesList } from '~/helpers/handlesApi'
import { handlesStanding, type HandlesStanding } from '~/helpers/handles'
import { useOwnedItems } from '~/hooks/useOwnedList'
import { useRevokedSeeds } from '~/hooks/useRevokedSeeds'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'

export type HandlesData = {
  token: string | null
  /** Null until the API has answered, or when there is no session. */
  list: HandlesList | null
  standing: HandlesStanding | null
  error: string | null
  /** Reads the list again; resolves with it, or null when there's no session or it failed. */
  refresh: () => Promise<HandlesList | null>
  /** No wallet is connected, so there is no session to ask with. */
  signedOut: boolean
  /** Signs in with the connected wallet; may ask it to sign. */
  signIn: () => Promise<string | null>
}

/**
 * The wallet’s handles from permapress-api, once there is a session to ask with. It never opens
 * one itself. `enabled` is false where the handles flag may be off, and nothing is read.
 */
export function useHandles({ enabled = true }: { enabled?: boolean } = {}): HandlesData {
  const account = useActiveAccount()
  const { token, status, error: billingError, ensureSession } = useBillingSession()
  const [list, setList] = useState<HandlesList | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (): Promise<HandlesList | null> => {
    if (!enabled || !token) return null
    try {
      const next = await fetchHandles(token)
      setList(next)
      setError(null)
      return next
    } catch (err) {
      console.warn('Handles failed', err)
      setError('Couldn’t load your handles. Reload to try again.')
      return null
    }
  }, [enabled, token])

  useEffect(() => {
    setList(null)
    void refresh()
  }, [refresh])

  const premium = readPremium(token, status, billingError)
  const standing = list ? handlesStanding(list, premium) : null
  return { token, list, standing, error, refresh, signedOut: !account?.address, signIn: ensureSession }
}

/** A page a handle may open: the wallet's own identity, publication or portfolio. */
export type HandleTarget = {
  item: IItem<any>
  schema: HandleSchema
  /** Published and not unpublished, so the host has its page (0081). */
  live: boolean
}

const keepAll = () => true

/**
 * The wallet's identities, portfolios and publications, in the picker's order (0285). The API
 * re-checks ownership on every claim and point; this list is a convenience. `loaded` is false
 * until all three lists and their revocations have answered, so nothing reads as gone too early.
 */
export function useHandleTargets(): { targets: HandleTarget[]; loaded: boolean } {
  const portfolios = useOwnedItems('Portfolio', keepAll)
  const identities = useOwnedItems('Identity', keepAll)
  const publications = useOwnedItems('Publication', keepAll)
  const all = useMemo(
    () => [
      ...portfolios.items.map((item) => ({ item, schema: 'portfolio' as const })),
      ...identities.items.map((item) => ({ item, schema: 'identity' as const })),
      ...publications.items.map((item) => ({ item, schema: 'publication' as const })),
    ],
    [portfolios.items, identities.items, publications.items],
  )
  const uids = useMemo(
    () => all.flatMap(({ item }) => (isValidEasAttestationUid(item.seedUid) ? [item.seedUid as string] : [])),
    [all],
  )
  const revoked = useRevokedSeeds(uids)
  const targets = useMemo(
    () =>
      all.map(({ item, schema }) => ({
        item,
        schema,
        live: isValidEasAttestationUid(item.seedUid) && !revoked.has(item.seedUid),
      })),
    [all, revoked],
  )
  const loaded = !portfolios.isLoading && !identities.isLoading && !publications.isLoading
  return { targets, loaded }
}

/** The wallet's page a handle points at, live or not; null when this device doesn't have it. */
export function findTarget(targets: HandleTarget[], seedUid: string): HandleTarget | null {
  const uid = seedUid.toLowerCase()
  return targets.find((t) => t.item.seedUid?.toLowerCase() === uid) ?? null
}
