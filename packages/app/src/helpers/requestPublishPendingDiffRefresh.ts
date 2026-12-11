/** Dispatched on `window` so list rows and other trees can refetch after a publish completes. */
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
