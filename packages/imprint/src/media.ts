const ARWEAVE_TX_ID = /^[a-zA-Z0-9_-]{43}$/
/** Public HTTP gateway for reader-facing URLs — do not use ar.seedprotocol.io (often unreachable). */
const DEFAULT_GATEWAY_HOST = 'arweave.net'
const DEFAULT_GATEWAY = `https://${DEFAULT_GATEWAY_HOST}`
/** Proprietary Seed gateway — rewrite to the public host when present in cached/assembled URLs. */
const SEED_GATEWAY_HOST = 'ar.seedprotocol.io'

/** Whether a value is an Arweave transaction id: 43 base64url characters and nothing else. */
export function isArweaveTxId(value: string): boolean {
  return ARWEAVE_TX_ID.test(value)
}

type MediaRoute = {
  /** Path prefix, e.g. `/media`; media for a tx id is `{path}/{txId}`. */
  path: string
  /**
   * The tx id of a link to a whole transaction (`ar://`, `/raw/{tx}`, a gateway's `/{tx}`), or
   * null for any other URL, including one with a path, query or hash after the id.
   */
  linkTx: (url: string) => string | null
}

let mediaRoute: MediaRoute | null = null

/**
 * Name reader-facing media by the host's media route instead of a gateway (0239). The site sets
 * this once per isolate; until then, and in the authoring app, media URLs name the public gateway.
 */
export function configureMediaRoute(route: MediaRoute | null): void {
  mediaRoute = route ? { ...route, path: route.path.replace(/\/$/, '') } : null
}

/** Build a public gateway URL for a transaction id. */
export function gatewayUrlForTx(txId: string): string {
  return `${DEFAULT_GATEWAY}/${txId.trim()}`
}

/** The media route URL for a transaction id when one is configured, else the public gateway's. */
function readerUrlForTx(txId: string): string {
  return mediaRoute ? `${mediaRoute.path}/${txId.trim()}` : gatewayUrlForTx(txId)
}

/**
 * A URL from content (a post body's `img src` or `a href`, say) as the reader should load it:
 * through the media route when it links a whole transaction, otherwise unchanged.
 */
export function readerMediaSrc(url: string): string {
  if (!mediaRoute) return url
  const tx = mediaRoute.linkTx(url.trim())
  return tx ? readerUrlForTx(tx) : url
}

/** {@link readerMediaSrc} for each candidate of a `srcset`. */
export function readerMediaSrcset(srcset: string): string {
  if (!mediaRoute) return srcset
  return srcset
    .split(',')
    .map((candidate) => {
      const [url, ...descriptor] = candidate.trim().split(/\s+/)
      return url ? [readerMediaSrc(url), ...descriptor].join(' ') : candidate
    })
    .join(', ')
}

/**
 * Prefer the public HTTP gateway for reader-facing media, or the media route when configured.
 * Rewrites `ar.seedprotocol.io` (and bare tx ids) onto {@link DEFAULT_GATEWAY}.
 */
function toPublicGatewayUrl(url: string): string {
  const trimmed = url.trim()
  const routed = readerMediaSrc(trimmed)
  if (routed !== trimmed) return routed
  try {
    const parsed = new URL(trimmed)
    if (parsed.hostname === SEED_GATEWAY_HOST) {
      const seg = parsed.pathname.replace(/^\/+/, '').split('/')[0]
      if (seg && isArweaveTxId(seg)) return gatewayUrlForTx(seg)
      parsed.protocol = 'https:'
      parsed.hostname = DEFAULT_GATEWAY_HOST
      return parsed.toString()
    }
  } catch {
    /* not an absolute URL */
  }
  return trimmed
}

/**
 * Publication banner: `coverImage` on current seeds, `image` on older sealed heads.
 * `blob:` URLs are authoring-app local and are not a public banner.
 */
export function publicationCoverUrl(data: Record<string, unknown>): string | null {
  return mediaUrl(data.coverImage ?? data.cover_image ?? data.image)
}

/**
 * Image fields read under their schema name, else the snake-case name query can give an expanded
 * image relation (`avatar_image`).
 */
export function identityAvatarUrl(data: Record<string, unknown>): string | null {
  return mediaUrl(data.avatarImage ?? data.avatar_image)
}

export function identityCoverUrl(data: Record<string, unknown>): string | null {
  return mediaUrl(data.coverImage ?? data.cover_image)
}

export function postFeatureUrl(data: Record<string, unknown>): string | null {
  return mediaUrl(data.featureImage ?? data.feature_image)
}

/** Resolve an image property (tx id, URL, or expanded image seed) to a gateway URL. */
export function mediaUrl(value: unknown): string | null {
  if (!value) return null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    if (trimmed.startsWith('blob:')) return null
    if (isArweaveTxId(trimmed)) return readerUrlForTx(trimmed)
    if (/^https?:\/\//i.test(trimmed)) return toPublicGatewayUrl(trimmed)
    return null
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>
    const tx =
      (typeof o.storageTransactionId === 'string' && o.storageTransactionId) ||
      (typeof o.storage_transaction_id === 'string' && o.storage_transaction_id) ||
      null
    if (tx && isArweaveTxId(tx)) return readerUrlForTx(tx)
    const url =
      (typeof o.arweaveUrl === 'string' && o.arweaveUrl) ||
      (typeof o.url === 'string' && o.url) ||
      null
    if (url) return toPublicGatewayUrl(url)
  }
  return null
}

export function arweaveTxFromMedia(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (isArweaveTxId(trimmed)) return trimmed
    // The Seed SDK writes `ar://{tx}` into Html under `htmlArweaveRefs: 'ar'`.
    const ar = /^ar:\/\/([^/?#]+)/i.exec(trimmed)?.[1]
    if (ar) return isArweaveTxId(ar) ? ar : null
    try {
      const u = new URL(trimmed)
      const segments = u.pathname.replace(/^\/+/, '').split('/')
      // Query 0.7.12 names storage `{read gateway}/raw/{tx}`, and a read gateway can sit under a
      // path; older records name `{gateway}/{tx}`.
      const raw = segments.indexOf('raw')
      const seg = raw >= 0 ? segments[raw + 1] : segments[0]
      if (seg && isArweaveTxId(seg)) return seg
    } catch {
      /* ignore */
    }
    return null
  }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    const tx =
      (typeof o.storageTransactionId === 'string' && o.storageTransactionId) ||
      (typeof o.storage_transaction_id === 'string' && o.storage_transaction_id) ||
      null
    if (tx && isArweaveTxId(tx)) return tx
  }
  return null
}
