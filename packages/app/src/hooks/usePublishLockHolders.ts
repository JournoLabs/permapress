import { useEffect, useSyncExternalStore } from 'react'
import {
  getPublishWallet,
  onPublishLockHolderChange,
  PublishManager,
  publishLockHolder,
  type PublishLockHolder,
  type PublishProcessRecord,
} from '@seedprotocol/publish'
import { createHolderGrace, type ShownHolders } from '~/helpers/publishHolderGrace'

/*
 * Which tab runs each Seed publish in progress (0304). Every tab sees the same `in_progress` rows,
 * and the answer changes without the row changing when the running tab closes and another takes
 * the publish over, so the host reads it again when Seed says a seed's holder may have changed
 * (`onPublishLockHolderChange`). A `'none'` is shown only once it outlasts `NONE_GRACE_MS`. Hosted
 * once, in `App`, by `useRunHoldsHost`; the Running card and the holds read the result.
 */

export type PublishHolders = ShownHolders

let holders: PublishHolders = new Map()
/** Null with no publish wallet registered. Read with the holders, so it is as fresh as they are. */
let walletAddresses: ReadonlySet<string> | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notify() {
  for (const listener of listeners) listener()
}

function sameAddresses(a: ReadonlySet<string> | null, b: ReadonlySet<string> | null): boolean {
  if (a === null || b === null) return a === b
  return a.size === b.size && [...a].every((address) => b.has(address))
}

/**
 * The addresses the registered wallet may publish as, by Seed 0.8.4's rule (`publishAddressesOf`,
 * not exported): its publisher, sender and signer, and its owned addresses. Lowercase.
 */
function readWalletAddresses(): ReadonlySet<string> | null {
  const wallet = getPublishWallet()
  if (!wallet) return null
  const addresses = [wallet.publisherAddress, wallet.txSender?.address, wallet.signer?.address, ...(wallet.ownedAddresses ?? [])]
  return new Set(addresses.filter((a): a is string => typeof a === 'string' && a !== '').map((a) => a.toLowerCase()))
}

function refreshWalletAddresses() {
  const next = readWalletAddresses()
  if (sameAddresses(walletAddresses, next)) return
  walletAddresses = next
  notify()
}

/** One seed's holder. A publish this tab's manager has is this tab's, whatever the lock says. */
async function readHolder(seedLocalId: string): Promise<PublishLockHolder> {
  // Covers the moment after this tab releases a lock, before the row says it ended.
  if (PublishManager.getPublish(seedLocalId)) return 'here'
  try {
    return await publishLockHolder(seedLocalId)
  } catch {
    // Unknown counts as this tab's, as before 0295.
    return 'here'
  }
}

/** The seeds in progress, and the latest read asked for each, so a slower earlier read is dropped. */
let inProgress: ReadonlySet<string> = new Set()
const readSeq = new Map<string, number>()

function read(seedLocalId: string): void {
  if (!inProgress.has(seedLocalId)) return
  const seq = (readSeq.get(seedLocalId) ?? 0) + 1
  readSeq.set(seedLocalId, seq)
  void readHolder(seedLocalId).then((holder) => {
    if (readSeq.get(seedLocalId) !== seq || !inProgress.has(seedLocalId)) return
    grace.read(seedLocalId, holder)
    refreshWalletAddresses()
  })
}

const grace = createHolderGrace({
  reread: read,
  onChange: (shown) => {
    holders = shown
    notify()
  },
})

/**
 * Reads every in-progress publish's holder and the wallet again. For a change Seed sends no event
 * for: the registered wallet, which decides whether a publish no tab runs can carry on here.
 */
export function readPublishHoldersAgain(): void {
  refreshWalletAddresses()
  for (const id of inProgress) read(id)
}

/** Hosted once: reads the holders when the rows change and when Seed says a holder may have changed. */
export function usePublishLockHoldersHost(records: PublishProcessRecord[] | undefined): void {
  const seeds = [...new Set((records ?? []).filter((r) => r.status === 'in_progress').map((r) => r.seedLocalId))]
    .sort()
    .join('\n')

  useEffect(() => {
    inProgress = new Set(seeds ? seeds.split('\n') : [])
    for (const id of [...readSeq.keys()]) if (!inProgress.has(id)) readSeq.delete(id)
    grace.keep(inProgress)
    if (inProgress.size === 0) {
      if (walletAddresses !== null) {
        walletAddresses = null
        notify()
      }
      return
    }
    readPublishHoldersAgain()
    return onPublishLockHolderChange(read)
  }, [seeds])
}

export function usePublishLockHolders(): PublishHolders {
  return useSyncExternalStore(subscribe, () => holders)
}

/** The registered publish wallet's addresses, as of the last holder read; null with none. */
export function usePublishWalletAddresses(): ReadonlySet<string> | null {
  return useSyncExternalStore(subscribe, () => walletAddresses)
}
