import type { VercelRequest, VercelResponse } from '@vercel/node'

function apiOrigin(): string | null {
  const raw = process.env.PERMAPRESS_API_ORIGIN?.trim()
  if (!raw) return null
  return raw.replace(/\/$/, '')
}

/**
 * Forward /api/auth/*, /api/billing/*, /api/beta/*, /api/auto-publish/* and /api/fetch-text to
 * Django at PERMAPRESS_API_ORIGIN. Does not proxy Stripe webhooks (those hit api.permapress.xyz directly).
 */
export async function proxyBillingRequest(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  const origin = apiOrigin()
  if (!origin) {
    res.status(502).json({ error: 'PERMAPRESS_API_ORIGIN is not configured' })
    return
  }

  // Outside Next.js, Vercel's `[...path]` matches one segment only. vercel.json rewrites deeper
  // paths onto it with the real path in `__path`; read it from whichever of url/query carries it.
  const incoming = new URL(req.url || '/', 'http://proxy.invalid')
  const rewritten =
    incoming.searchParams.get('__path') ??
    (typeof req.query.__path === 'string' ? req.query.__path : null)
  incoming.searchParams.delete('__path')
  const path = rewritten ? `/api/${rewritten}` : incoming.pathname
  const target = `${origin}${path}${incoming.search}`

  const headers = new Headers()
  const auth = req.headers.authorization
  if (typeof auth === 'string') headers.set('Authorization', auth)
  const contentType = req.headers['content-type']
  if (typeof contentType === 'string') headers.set('Content-Type', contentType)

  const method = (req.method || 'GET').toUpperCase()
  const init: RequestInit = { method, headers }

  if (method !== 'GET' && method !== 'HEAD') {
    if (typeof req.body === 'string') {
      init.body = req.body
    } else if (req.body != null) {
      init.body = JSON.stringify(req.body)
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
      }
    }
  }

  let upstream: Response
  try {
    upstream = await fetch(target, init)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    res.status(502).json({ error: `Upstream API unreachable: ${msg}` })
    return
  }

  // Bytes, not text: resolve-media returns images and audio.
  const body = Buffer.from(await upstream.arrayBuffer())
  const upstreamType = upstream.headers.get('content-type')
  if (upstreamType) res.setHeader('Content-Type', upstreamType)
  const cacheControl = upstream.headers.get('cache-control')
  if (cacheControl) res.setHeader('Cache-Control', cacheControl)
  res.status(upstream.status).send(body)
}
