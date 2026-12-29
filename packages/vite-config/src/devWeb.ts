import { resolveApiOrigins } from './apiOrigins.ts'
import type { Env } from './env.ts'
import { defaultTwinJsonPath, isTwinRequested, readTwinJson, twinEnv } from './twin.ts'

/**
 * The Reader's `PUBLIC_CHAIN*` for the twin: the same overrides the app's twin plugin sets as
 * `VITE_CHAIN*`. Empty unless `CHAIN=twin`.
 */
function readerTwinEnv(env: Env, workspaceRoot: string): Env {
  if (!isTwinRequested(env)) return {}
  const file = env.SEED_TWIN_JSON?.trim() || defaultTwinJsonPath(workspaceRoot)
  return Object.fromEntries(
    Object.entries(twinEnv(readTwinJson(file)))
      .filter(([key]) => key.startsWith('VITE_CHAIN'))
      .map(([key, value]) => [key.replace(/^VITE_/, 'PUBLIC_'), value]),
  )
}

/**
 * What `scripts/dev-web.mjs` starts the Reader and the app with. Both get the whole of `env`, so
 * they agree on the chain, the API and anything else it names.
 */
export function devWebEnvs(
  env: Env,
  options: {
    workspaceRoot: string
    /** Vite's own port, behind the host proxy. */
    appPort: number
    publicPort: number
    appHost: string
    /** The local site, which is the app's public host unless `VITE_PUBLIC_HOST` names one. */
    siteOrigin: string
  },
): { reader: Env; app: Env; apiOrigin: string; publicHost: string } {
  const { apiOrigin } = resolveApiOrigins(env)
  const publicHost = env.VITE_PUBLIC_HOST || options.siteOrigin
  return {
    apiOrigin,
    publicHost,
    reader: {
      ...env,
      ...readerTwinEnv(env, options.workspaceRoot),
      // Astro's update check writes `.astro/settings.json`, which restarts any other Astro running
      // from this clone (`dev:reader`, whose script sets this too). Under Bun a restarted server
      // keeps its old port and no longer answers on it, so `dev:web` never becomes ready.
      ASTRO_DISABLE_UPDATE_CHECK: 'true',
    },
    app: {
      ...env,
      // Internal listen port (vite.config prefers PERMAPRESS_DEV_INTERNAL_PORT)
      VITE_PORT: String(options.appPort),
      PORT: String(options.appPort),
      PERMAPRESS_DEV_INTERNAL_PORT: String(options.appPort),
      PERMAPRESS_DEV_PUBLIC_HOST: options.appHost,
      PERMAPRESS_DEV_PUBLIC_PORT: String(options.publicPort),
      PERMAPRESS_DEV_PUBLIC_PROTOCOL: 'https',
      PERMAPRESS_API_ORIGIN: apiOrigin,
      VITE_PUBLIC_HOST: publicHost,
    },
  }
}
