import { useEffect, useState } from 'react'
import { ADDRESSES_PERSISTED_EVENT, eventEmitter, isItemOwned, type IItem } from '@seedprotocol/sdk'

/**
 * Whether Seed would accept writes to this item, re-checked whenever the owned addresses change.
 * `null` until the first check. Seed 0.7.4 refuses and rolls back an assignment on an item none
 * of the session's addresses own, so a form left editable would revert each keystroke. A draft
 * that has never had a publisher is owned whatever the owned addresses are (Seed after 0.7.4):
 * it was written with no wallet connected and goes to the next wallet that connects.
 */
export function useIsItemOwned(item: IItem<any> | null | undefined): boolean | null {
  const [owned, setOwned] = useState<boolean | null>(null)
  const seedLocalId = item?.seedLocalId
  const seedUid = item?.seedUid
  // Re-check when the publisher changes (a publish, or the claim on connect). The claim leaves the
  // answer as it was: the draft is owned before and after.
  const publisher = (item as { publisher?: string } | null | undefined)?.publisher

  useEffect(() => {
    if (!seedLocalId && !seedUid) {
      setOwned(null)
      return
    }
    let cancelled = false
    const check = () => {
      void isItemOwned({ seedLocalId, seedUid })
        .then((next) => {
          if (!cancelled) setOwned(next)
        })
        .catch(() => {
          if (!cancelled) setOwned(null)
        })
    }
    check()
    eventEmitter.on(ADDRESSES_PERSISTED_EVENT, check)
    return () => {
      cancelled = true
      eventEmitter.off(ADDRESSES_PERSISTED_EVENT, check)
    }
  }, [seedLocalId, seedUid, publisher])

  return owned
}
