/**
 * Dispatched on `window` after any property write, removal or publish, so the publish chip, list
 * rows and other trees that show a pending diff read it again.
 */
export const PUBLISH_PENDING_DIFF_REFRESH_EVENT = 'permapress:publishPendingDiffRefresh'

export type PublishPendingDiffRefreshDetail = {
  /** When set, only hooks for this local id refresh; omit to refresh all subscribers. */
  seedLocalId?: string
}

export function requestPublishPendingDiffRefresh(
  detail?: PublishPendingDiffRefreshDetail,
): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<PublishPendingDiffRefreshDetail>(PUBLISH_PENDING_DIFF_REFRESH_EVENT, {
      detail: detail ?? {},
    }),
  )
}
