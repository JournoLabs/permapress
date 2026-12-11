/** Where dev reaches permapress-api when nothing names it: the local Traefik host. */
export const DEFAULT_LOCAL_API_ORIGIN = 'http://api.local.permapress.xyz'

/**
 * permapress-api's origin for the dev server's `/api/*` proxy, and where a relative
 * `/api/seed-gateway` is proxied. One resolver, so the twin banner and the dev proxy name the same
 * host.
 */
export function resolveApiOrigins(env: Record<string, string | undefined>): {
  apiOrigin: string
  seedGatewayProxyTarget: string
} {
  const apiOrigin = (env.PERMAPRESS_API_ORIGIN?.trim() || DEFAULT_LOCAL_API_ORIGIN).replace(/\/$/, '')
  const seedGatewayProxyTarget =
    (env.SEED_GATEWAY_PROXY_ORIGIN || env.VITE_SEED_GATEWAY_PROXY_ORIGIN || '').trim() || apiOrigin
  return { apiOrigin, seedGatewayProxyTarget }
}
