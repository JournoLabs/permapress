/**
 * On web, legacy hash bookmarks (`/#/posts`) are redirected to path URLs (`/posts`).
 */
export function redirectLegacyHashRoutes(): void {
  if (typeof window === 'undefined') return
  if (window.location.hash.startsWith('#/')) {
    const pathWithQuery = window.location.hash.slice(1)
    window.history.replaceState(null, '', pathWithQuery)
  }
}
