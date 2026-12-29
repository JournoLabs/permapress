/** The gateway's public path, and the one the Reader's servers read on (0356). */
const PUBLIC_PATH = '/api/seed-gateway'
const READER_PATH = '/api/reader-gateway'

const INSTALLED = Symbol.for('permapress.gatewayFetch')
type MarkedFetch = typeof fetch & { [INSTALLED]?: true }

/**
 * Where to read `input` as the Reader, or null when it isn't a read of our gateway, or either
 * setting is missing. Read from the env on each call: tests set it.
 */
function readerRoute(input: string | URL | Request, init?: RequestInit) {
  const secret = process.env.READER_GATEWAY_SECRET?.trim()
  const base = process.env.SEED_GATEWAY_READ_URL?.trim()
  // The Seed packages pass addresses. A Request goes out as it is.
  if (!secret || !base || input instanceof Request) return null
  // `Headers` throws on anything else, and quotes it.
  if (!/^[\x21-\x7e]+$/.test(secret)) return null
  const method = init?.method?.toUpperCase() ?? 'GET'
  if (method !== 'GET' && method !== 'HEAD') return null
  if (!URL.canParse(base) || !URL.canParse(String(input))) return null
  const url = new URL(input)
  const ours = new URL(base)
  if (ours.pathname.replace(/\/$/, '') !== PUBLIC_PATH) return null
  if (url.origin !== ours.origin || !url.pathname.startsWith(`${PUBLIC_PATH}/`)) return null
  url.pathname = READER_PATH + url.pathname.slice(PUBLIC_PATH.length)
  return { url: url.href, secret }
}

/**
 * Sends this server's reads of our gateway to the Reader's own path, whose limits allow for all our
 * readers (0356). It wraps the global `fetch` because the Seed packages take no headers for a read.
 * The secret can't go in `SEED_GATEWAY_READ_URL`: `/media` redirects and links in post bodies name
 * that address.
 */
export function installGatewayFetch(): void {
  const original = globalThis.fetch as MarkedFetch
  if (original[INSTALLED]) return
  const readerFetch = async (input: string | URL | Request, init?: RequestInit) => {
    const route = readerRoute(input, init)
    if (!route) return original(input, init)
    const headers = new Headers(init?.headers)
    // `fetch` drops this header when a redirect leaves the host. It would keep one of our own.
    headers.set('Authorization', `Bearer ${route.secret}`)
    const res = await original(route.url, { ...init, headers })
    if (res.status !== 401) return res
    console.error('[gateway] READER_GATEWAY_SECRET was refused; read on the public path instead')
    await res.body?.cancel().catch(() => {})
    return original(input, init)
  }
  globalThis.fetch = Object.assign(readerFetch, original, {
    [INSTALLED]: true as const,
  })
}
