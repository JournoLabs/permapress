import { isSeedUid } from '@permapress/imprint'
import { siteGetSeed, type SeedRecord } from './query'
import { siteConfig } from './siteConfig'

/**
 * `/@{handle}` (0281): the API says which page a handle opens, and the site renders that page
 * from the chain. Any answer but a clear one is a 404; the route never renders a guess.
 */

export type HandleSchema = 'identity' | 'publication' | 'portfolio'

export type HandleOk = { status: 'ok'; schema: HandleSchema; seed: SeedRecord }
/** No such handle, or its page is gone: the 404 caches as any other. */
export type HandleMiss = { status: 'not_found' }
/** The API didn't answer in time or answered with an error: a 404 that caches briefly. */
export type HandleUnavailable = { status: 'unavailable' }
export type HandleResult = HandleOk | HandleMiss | HandleUnavailable

export const HANDLE_RESOLVE_TIMEOUT_MS = 2000

const SCHEMAS = new Set<string>(['identity', 'publication', 'portfolio'])
/** The shape 0283 allows, checked before a request so junk paths never reach the API. */
const HANDLE = /^[a-z0-9-]{3,30}$/

/**
 * The API's origin: `PERMAPRESS_API_URL`, else the origin of `SEED_GATEWAY_READ_URL`, which is
 * served by the same API in both environments. Neither set, or a site that isn't permapress.xyz:
 * null, and every handle is a 404.
 */
export function handleApiOrigin(
  env: Record<string, string | undefined> = {
    PERMAPRESS_API_URL: process.env.PERMAPRESS_API_URL,
    SEED_GATEWAY_READ_URL: process.env.SEED_GATEWAY_READ_URL,
  },
  permapress = siteConfig().permapress,
): string | null {
  if (!permapress) return null
  for (const raw of [env.PERMAPRESS_API_URL, env.SEED_GATEWAY_READ_URL]) {
    const value = raw?.trim()
    if (!value) continue
    try {
      return new URL(value).origin
    } catch {
      // A malformed value is as good as unset; try the next.
    }
  }
  return null
}

/** The `{handle}` in `/@{handle}`, lowercased, or null when it can't be a handle. */
export function handleFromParam(param: string | undefined): string | null {
  if (!param) return null
  let handle: string
  try {
    handle = decodeURIComponent(param)
  } catch {
    return null
  }
  // `/%40name` arrives as `@name` when the router matched the encoded form.
  handle = handle.replace(/^@/, '').trim().toLowerCase()
  return HANDLE.test(handle) ? handle : null
}

/**
 * `/@{handle}` when a first segment that reached another route is a handle's: a client that
 * percent-encodes the `@` sends `/%40name`, which the router gives to `[pub]`. Else null, as on
 * a site without handles.
 */
export function handlePathForSegment(
  segment: string,
  permapress = siteConfig().permapress,
): string | null {
  if (!permapress || !/^(@|%40)/i.test(segment)) return null
  const handle = handleFromParam(segment)
  return handle ? `/@${handle}` : null
}

type Lookup =
  | { status: 'ok'; seedUid: string; schema: HandleSchema }
  | HandleMiss
  | HandleUnavailable

type LookupOptions = {
  origin?: string | null
  fetch?: typeof fetch
  timeoutMs?: number
}

/** The API's resolve call: `GET /api/handles/{handle}/resolve`, no auth. */
export async function lookupHandle(handle: string, options: LookupOptions = {}): Promise<Lookup> {
  const origin = options.origin === undefined ? handleApiOrigin() : options.origin
  if (!origin) return { status: 'not_found' }
  const doFetch = options.fetch ?? fetch
  const url = `${origin}/api/handles/${encodeURIComponent(handle)}/resolve`
  let res: Response
  try {
    res = await doFetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(options.timeoutMs ?? HANDLE_RESOLVE_TIMEOUT_MS),
    })
  } catch {
    return { status: 'unavailable' }
  }
  if (res.status === 404) return { status: 'not_found' }
  if (!res.ok) return { status: 'unavailable' }
  let body: unknown
  try {
    body = await res.json()
  } catch {
    return { status: 'unavailable' }
  }
  const { seedUid, schema } = (body ?? {}) as { seedUid?: unknown; schema?: unknown }
  if (!isSeedUid(seedUid)) return { status: 'unavailable' }
  if (typeof schema !== 'string' || !SCHEMAS.has(schema)) return { status: 'unavailable' }
  return { status: 'ok', seedUid: seedUid.trim(), schema: schema as HandleSchema }
}

/**
 * The page a handle opens: the API's answer, then the seed read with getSeed, so a revoked target
 * is a miss (0081). A seed whose schema isn't the one the API recorded is a miss too.
 */
export async function resolveHandle(param: string | undefined, options: LookupOptions = {}): Promise<HandleResult> {
  const handle = handleFromParam(param)
  if (!handle) return { status: 'not_found' }
  const found = await lookupHandle(handle, options)
  if (found.status !== 'ok') return found
  const seed = await siteGetSeed(found.seedUid)
  if (!seed || seed.schemaName !== found.schema) return { status: 'not_found' }
  return { status: 'ok', schema: found.schema, seed }
}
