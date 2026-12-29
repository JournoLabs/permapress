import {
  formatPublishCostUsd,
  isVisiblePublishCostUsd,
  type PublishCostSnapshot,
} from './publishCost'

export type { PublishCostSnapshot }

const snapshots = new Map<string, PublishCostSnapshot>()

/**
 * Keeps what a run was quoted, for its **This run** line (0129). Call it as the run starts. It
 * replaces the record's last run, whose cost isn't this one's: with no quote, or one that isn't a
 * cost, the record has none.
 */
export function rememberPublishCost(seedLocalId: string, snapshot: PublishCostSnapshot | null): void {
  if (!seedLocalId) return
  clearPublishCost(seedLocalId)
  if (!snapshot) return
  if (!Number.isFinite(snapshot.youPay) || !Number.isFinite(snapshot.networkUsd)) return
  if (snapshot.youPay <= 0 && snapshot.networkUsd <= 0) return
  snapshots.set(seedLocalId, snapshot)
}

export function readPublishCost(
  seedLocalId: string | undefined | null,
): PublishCostSnapshot | null {
  if (!seedLocalId) return null
  return snapshots.get(seedLocalId) ?? null
}

export function formatFrozenPublishCost(snapshot: PublishCostSnapshot): string {
  if (isVisiblePublishCostUsd(snapshot.youPay)) return formatPublishCostUsd(snapshot.youPay)
  return 'Covered'
}

export function clearPublishCost(seedLocalId: string): void {
  snapshots.delete(seedLocalId)
}
