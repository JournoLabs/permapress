/** CDN cache headers — Phase 1 honest SWR, not the full 0049 KV stack. */
type CacheHeaders = { 'Cache-Control': string }

/** Sets a page's `Cache-Control` from one of the helpers below. */
export function applyCache(astro: { response: { headers: Headers } }, cache: CacheHeaders): void {
  astro.response.headers.set('Cache-Control', cache['Cache-Control'])
}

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
 * A post whose body no gateway served yet, so the page prints its transaction URL, or whose
 * history EAS didn't answer for, so the record panel prints the head alone (and a `/v/{version}`
 * page answers 503). No stale serve: a day of SWR kept such a render up long after the gateways
 * had the body.
 */
export function bodyUnreadCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=15',
  }
}

/** A post page: the short headers while its body or its history is unread, else 60 s. */
export function postCacheHeaders(read: { bodyUnread: boolean; historyFailed: boolean }): CacheHeaders {
  return read.bodyUnread || read.historyFailed ? bodyUnreadCacheHeaders() : postPageCacheHeaders()
}

/**
 * A post route that found nothing. A post published seconds ago may not be in the indexer yet, so
 * its 404 is held for seconds, not minutes, and never served stale (0290).
 */
export function postNegativeCacheHeaders(): CacheHeaders {
  return {
    'Cache-Control': 'public, s-maxage=10',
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
