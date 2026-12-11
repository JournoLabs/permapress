import type { Connect, Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'

const MOUNT_PATH = '/api/fetch-text'

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase()
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '0.0.0.0') return true
  if (h.endsWith('.local')) return true
  if (/^10\./.test(h)) return true
  if (/^192\.168\./.test(h)) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true
  return false
}

async function handleFetchText(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const parsed = new URL(req.url ?? '', 'http://127.0.0.1')
  const target = parsed.searchParams.get('url')
  if (!target) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('Missing url query parameter')
    return
  }

  let targetUrl: URL
  try {
    targetUrl = new URL(target)
  } catch {
    res.statusCode = 400
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('Invalid url')
    return
  }

  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    res.statusCode = 400
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('Only http(s) URLs are allowed')
    return
  }

  if (isBlockedHost(targetUrl.hostname)) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.end('URL host is not allowed')
    return
  }

  const upstream = await fetch(targetUrl.toString(), {
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent': 'PermapressImport/1.0',
    },
    redirect: 'follow',
  })
  const text = await upstream.text()
  res.statusCode = upstream.ok ? 200 : upstream.status
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(text)
}

function attachFetchTextMiddleware(middlewares: Connect.Server): void {
  middlewares.use((req, res, next) => {
    const pathOnly = (req.url ?? '').split('?')[0]
    if (pathOnly !== MOUNT_PATH) {
      next()
      return
    }
    handleFetchText(req, res).catch((err) => {
      if (!res.headersSent) {
        res.statusCode = 502
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.end(err instanceof Error ? err.message : 'Upstream fetch failed')
      } else {
        res.destroy()
      }
    })
  })
}

/** Same-origin proxy so the browser SPA can import remote HTML without CORS. */
export function fetchTextProxyPlugin(): Plugin {
  return {
    name: 'permapress-fetch-text-proxy',
    configureServer(server) {
      attachFetchTextMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachFetchTextMiddleware(server.middlewares)
    },
  }
}
