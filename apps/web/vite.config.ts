import { defineConfig, loadEnv } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createRendererPlugins,
  createRendererResolveAliases,
  rendererOptimizeDepsInclude,
  resolveApiOrigins,
  seedSdkVersion,
  twinPlugin,
} from '@permapress/vite-config'
import { fetchTextProxyPlugin } from './fetchTextProxyPlugin'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(__dirname, '../..')
const appRoot = path.resolve(__dirname, '../../packages/app')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceRoot, '')
  // Prefer orchestrator-set internal port when running behind `scripts/dev-web.mjs`.
  const port = parseInt(
    process.env.PERMAPRESS_DEV_INTERNAL_PORT || env.VITE_PORT || env.PORT || '5173',
    10,
  )
  const publicHost = (process.env.PERMAPRESS_DEV_PUBLIC_HOST || '').trim()
  const publicPort = parseInt(process.env.PERMAPRESS_DEV_PUBLIC_PORT || '', 10)
  const publicProtocol =
    (process.env.PERMAPRESS_DEV_PUBLIC_PROTOCOL || 'http').trim() === 'https' ? 'https' : 'http'
  const behindHostProxy = Boolean(publicHost && Number.isFinite(publicPort) && publicPort > 0)
  const { apiOrigin: permapressApiOrigin, seedGatewayProxyTarget } = resolveApiOrigins({
    ...env,
    ...process.env,
  })
  // Preferred Path B: absolute URL to permapress-api Traefik (`…/api/seed-gateway`).
  // Relative base keeps a Vite proxy to the API host (no path strip) for transition.
  const seedGatewayProxyBaseUrl = (
    env.VITE_SEED_GATEWAY_PROXY_BASE_URL ||
    process.env.VITE_SEED_GATEWAY_PROXY_BASE_URL ||
    ''
  ).trim()
  const seedGatewayUsesAbsoluteProxy = /^https?:\/\//i.test(seedGatewayProxyBaseUrl)
  const rendererAliases = createRendererResolveAliases({ workspaceRoot, appRoot })
  const optimizeInclude = [...rendererOptimizeDepsInclude]
  const rendererPlugins = createRendererPlugins()

  const proxy: Record<string, { target: string; changeOrigin: boolean; rewrite?: (p: string) => string }> = {
    '/api/auth': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/billing': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/beta': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/auto-publish': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/handles': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/migrations': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/notifications': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/portfolio': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/publish': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/support-requests': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
    '/api/version': {
      target: permapressApiOrigin,
      changeOrigin: true,
    },
  }
  if (!seedGatewayUsesAbsoluteProxy) {
    // Relative `/api/seed-gateway` → Traefik on the API host (keep mount path).
    proxy['/api/seed-gateway'] = {
      target: seedGatewayProxyTarget,
      changeOrigin: true,
    }
  }

  return {
    root: appRoot,
    // Load `.env` from the repo root (not `packages/app`) so `import.meta.env.VITE_*` matches desktop/dev.
    envDir: workspaceRoot,
    define: {
      'import.meta.env.SEED_SDK_VERSION': JSON.stringify(seedSdkVersion(workspaceRoot)),
    },
    optimizeDeps: {
      include: optimizeInclude,
    },
    resolve: {
      alias: rendererAliases,
    },
    server: {
      host: behindHostProxy ? '127.0.0.1' : undefined,
      port,
      strictPort: behindHostProxy,
      ...(behindHostProxy
        ? {
            origin: `${publicProtocol}://${publicHost}:${publicPort}`,
            hmr: {
              protocol: publicProtocol === 'https' ? 'wss' : 'ws',
              host: publicHost,
              clientPort: publicPort,
            },
          }
        : {}),
      fs: {
        allow: [workspaceRoot, path.join(workspaceRoot, '../seed-protocol-sdk')],
      },
      // Billing, beta, Auto-publish, notifications, portfolio: same-origin `/api/*` → Django.
      // Path B: prefer absolute `VITE_SEED_GATEWAY_PROXY_BASE_URL` to Traefik; otherwise
      // proxy relative `/api/seed-gateway` to the API host without stripping the mount.
      proxy,
    },
    plugins: [twinPlugin({ workspaceRoot }), ...rendererPlugins, fetchTextProxyPlugin()],
    build: {
      outDir: path.join(__dirname, 'dist'),
      emptyOutDir: true,
    },
  }
})
