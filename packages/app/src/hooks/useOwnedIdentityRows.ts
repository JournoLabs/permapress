import { useMemo } from 'react'
import { relationUid, UNNAMED } from '@permapress/imprint'
import type { IItem } from '@seedprotocol/sdk'
import { recordName } from '~/helpers/recordName'
import { useOwnedItems } from '~/hooks/useOwnedList'
import { useSupportSession } from '~/support/SupportSessionContext'

export type IdentityRow = IItem<any> & {
  displayName?: string
  name?: string
  seedUid?: string
  seedLocalId?: string
  keptFor?: unknown
}

/** The publication a stand-in made on this page is kept for (0246). */
export type StandInKeeper = { ref: string; name: string }

export type OwnedIdentity = {
  /** The lookup ref: seed uid once published, local id until then. */
  ref: string
  name: string
  published: boolean
  /** The publication that keeps it, for a stand-in (0246). */
  keptFor?: string
  seedLocalId?: string
  seedUid?: string
}

function toOwned(row: IdentityRow): OwnedIdentity | null {
  const ref = row.seedUid || row.seedLocalId || ''
  if (!ref) return null
  return {
    ref,
    name: recordName(row, UNNAMED.Identity),
    published: Boolean(row.seedUid),
    keptFor: relationUid(row.keptFor) ?? undefined,
    seedLocalId: row.seedLocalId,
    seedUid: row.seedUid,
  }
}

const NO_ITEMS: readonly unknown[] = []

/**
 * Identities this wallet owns, out of the trash: the items (`rows`, for publishing) and the
 * picker's view of them (`owned`). One query for both; empty until Trash has answered. In support
 * mode, the owner's identities read from the network instead (0219): a staff browser has none of
 * them locally, and its Trash isn't the owner's.
 */
export function useOwnedIdentityRows(): { rows: IdentityRow[]; owned: OwnedIdentity[] } {
  const support = useSupportSession()
  const { items } = useOwnedItems('Identity')
  const source = (support.active ? support.records?.identities : items) ?? NO_ITEMS
  const all = source as unknown as IdentityRow[]
  // useItems returns a new array when a listed seed is published (Seed 0.7.9), but not when a
  // property changes, so the memo also keys on what the picker shows.
  const fields = all
    .map((row) => [row.displayName, row.name, relationUid(row.keptFor)].join('\u0000'))
    .join('\u0001')
  return useMemo(
    () => {
      const owned = all.map(toOwned).filter((row): row is OwnedIdentity => row !== null)
      return { rows: all, owned }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, fields],
  )
}

/** An entry's ref may be a local id that has since been published, or the other way round. */
export function identityForRef(
  identities: OwnedIdentity[],
  ref: string | undefined,
): OwnedIdentity | undefined {
  if (!ref) return undefined
  return identities.find(
    (identity) => identity.ref === ref || identity.seedLocalId === ref || identity.seedUid === ref,
  )
}
