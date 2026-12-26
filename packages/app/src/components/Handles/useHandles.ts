import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useActiveAccount } from 'thirdweb/react'
import type { IItem } from '@seedprotocol/sdk'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { readPremium } from '~/billing/premiumReading'
import { fetchHandles, type HandleSchema, type HandlesList } from '~/helpers/handlesApi'
import { useEasSyncInProgress } from '~/helpers/easSync'
import { handlePageState, handlesStanding, sameUid, type HandlePageState, type HandlesStanding } from '~/helpers/handles'
import { useOwnedItems } from '~/hooks/useOwnedList'
import { useRevokedSeeds, useSeedRevocations } from '~/hooks/useRevokedSeeds'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'

export type HandlesData = {
  token: string | null
  /** Null until the API has answered, or when there is no session. */
  list: HandlesList | null
  standing: HandlesStanding | null
  /** Why there is no list. Null while one is held, even if reading it again failed. */
  error: string | null
  /**
   * Reads the list again and shows it; resolves with it, or null when there's no session or the read
   * failed. `withToken` is a session signed a moment ago, which this render's `token` may not be yet.
   */
  refresh: (withToken?: string) => Promise<HandlesList | null>
  /** No wallet is connected, so there is no session to ask with. */
  signedOut: boolean
  /** Signs in with the connected wallet; may ask it to sign. */
  signIn: () => Promise<string | null>
}

/** The last answer, with the token it was read for. */
type Held = { token: string; list: HandlesList | null; failed: boolean }

/**
 * The wallet’s handles from permapress-api, once there is a session to ask with. It never opens
 * one itself. `enabled` is false where the handles flag may be off, and nothing is read.
 */
export function useHandles({ enabled = true }: { enabled?: boolean } = {}): HandlesData {
  const account = useActiveAccount()
  const { token, status, error: billingError, ensureSession } = useBillingSession()
  const [held, setHeld] = useState<Held | null>(null)
  const currentToken = useRef(token)
  currentToken.current = token
  const reads = useRef({ started: 0, shown: 0 })

  const refresh = useCallback(
    async (withToken?: string): Promise<HandlesList | null> => {
      const readFor = withToken ?? token
      if (!enabled || !readFor) return null
      const read = ++reads.current.started
      const list = await fetchHandles(readFor).catch((err) => {
        console.warn('Handles failed', err)
        return null
      })
      // An answer for another account, or one a later read has overtaken, isn't shown.
      if (readFor !== currentToken.current || read < reads.current.shown) return list
      if (list) {
        reads.current.shown = read
        setHeld({ token: readFor, list, failed: false })
      } else {
        setHeld((h) => (h?.token === readFor && h.list ? h : { token: readFor, list: null, failed: true }))
      }
      return list
    },
    [enabled, token],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  const mine = enabled && held?.token === token ? held : null
  const list = mine?.list ?? null
  const error = mine?.failed ? 'Couldn’t load your handles. Reload to try again.' : null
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
 * re-checks ownership on every claim and point; this list is a convenience. It leaves out what is
 * in Trash, so a page missing here may still be on the host: ask useHandlePageStates.
 */
export function useHandleTargets(): HandleTarget[] {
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
  return useMemo(
    () =>
      all.map(({ item, schema }) => ({
        item,
        schema,
        live: isValidEasAttestationUid(item.seedUid) && !revoked.has(item.seedUid),
      })),
    [all, revoked],
  )
}

/** The wallet's page with this uid, live or not; null when the list doesn't have it. */
export function findTarget(targets: HandleTarget[], seedUid: string | null | undefined): HandleTarget | null {
  return targets.find((t) => sameUid(t.item.seedUid, seedUid)) ?? null
}

/**
 * Whether the pages these handles open are on the host, by their own uids: a page in Trash is still
 * published. Null until this device has answered; read again when a sync from EAS ends.
 */
export function useHandlePageStates(seedUids: readonly string[]): (seedUid: string) => HandlePageState | null {
  const { answered, known } = useSeedRevocations(
    seedUids.map((uid) => uid.toLowerCase()),
    useEasSyncInProgress(),
  )
  return (seedUid) => (answered ? handlePageState(known.get(seedUid.toLowerCase())) : null)
}
