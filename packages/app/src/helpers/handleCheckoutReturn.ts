import type { HandleCheck, HandlesList } from '~/helpers/handlesApi'

/**
 * How a paid handle turned out (0303): the webhook claimed it for this wallet, or refunded because
 * someone else claimed it first or because the page left the host. `pending` is no answer yet.
 */
export type BoughtHandle = 'claimed' | 'claimedFirst' | 'pageGone' | 'pending'

const POLLS = 15

/**
 * Waits for the webhook to settle a handle's Checkout. `taken` from the check doesn't say who holds
 * the handle, and the webhook may have claimed it since the list was read, so only a list read after
 * that answer, without the handle, means someone else has it.
 */
export async function awaitBoughtHandle({
  handle,
  readList,
  check,
  pageGone,
  wait,
  polls = POLLS,
}: {
  handle: string
  /** The wallet's handles; null when the read failed. */
  readList: () => Promise<HandlesList | null>
  /** Null when the check failed. */
  check: () => Promise<HandleCheck | null>
  /** Whether the page is known to have been unpublished. One this device doesn't have isn't. */
  pageGone: () => boolean
  wait: () => Promise<void>
  polls?: number
}): Promise<BoughtHandle> {
  const holds = (list: HandlesList | null) => list?.handles.some((h) => h.handle === handle) ?? false
  for (let i = 0; i < polls; i++) {
    if (holds(await readList())) return 'claimed'
    const answer = await check()
    if (answer && answer.answer !== 'available') {
      const after = await readList()
      if (holds(after)) return 'claimed'
      if (after) return 'claimedFirst'
    } else if (answer && i > 0 && pageGone()) {
      // Still free, but the page was unpublished: the webhook refunded rather than claim.
      return 'pageGone'
    }
    await wait()
  }
  return 'pending'
}
