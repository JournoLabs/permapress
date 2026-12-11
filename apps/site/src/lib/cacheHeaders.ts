/** CDN cache headers — Phase 1 honest SWR, not the full 0049 KV stack. */
type CacheHeaders = { 'Cache-Control': string }
export function liveIndexCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=86400',
  }
}

export function postPageCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=86400',
  }
}

/**
 * A post whose body no gateway served yet, so the page prints its transaction URL. No stale serve:
 * a day of SWR kept such a render up long after the gateways had the body.
 */
export function bodyUnreadCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=15',
  }
}

export function negativeCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
  }
}

/**
 * `/@{handle}` when the API didn't answer in time or answered with an error. A 404, since the
 * route never guesses (0281), but no stale serve: a short outage mustn't keep it for two minutes.
 */
export function handleUnavailableCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=15',
  }
}

/**
 * A share image (0206). Its bytes never change, but whether the host may serve it does: five
 * minutes so Unpublish reaches it, then a background revalidation gets the 404.
 */
export function shareImageCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
  }
}

/**
 * A media redirect (0239). Its target had the bytes, which never change for an id, so an hour is
 * wrong only if that gateway has gone down since; the reader's `?attempt=` retry is another URL.
 */
export function mediaRedirectCacheHeaders(): HeadersInit {
  return {
    'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
  }
}

/** No gateway had the media and at least one didn't answer: ask again soon. */
export function mediaUnavailableCacheHeaders(): HeadersInit {
  return {
    'Cache-Control': 'public, s-maxage=15',
  }
}
