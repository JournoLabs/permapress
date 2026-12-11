import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { seedVitePlugin } from '@seedprotocol/sdk/vite'
import tailwindcss from '@tailwindcss/vite'
import type { Plugin, PluginOption } from 'vite'

export { twinPlugin } from './twin.ts'
export { resolveApiOrigins } from './apiOrigins.ts'

/** The installed Seed SDK's version, which is what the bundle holds, not the range asked for. */
export function seedSdkVersion(workspaceRoot: string): string {
  const manifest = path.join(workspaceRoot, 'node_modules/@seedprotocol/sdk/package.json')
  return (JSON.parse(fs.readFileSync(manifest, 'utf8')) as { version: string }).version
}

export interface RendererVitePaths {
  /** Repository root (contains node_modules). */
  workspaceRoot: string
  /** packages/app absolute path. */
  appRoot: string
}

export type RendererAliasEntry = {
  find: string | RegExp
  replacement: string
}

/** Bun often nests drizzle under the SDK; npm on CI usually hoists to root — resolve whichever exists. */
export function resolveDrizzleOrmRoot(workspaceRoot: string): string {
  const candidates = [
    path.join(workspaceRoot, 'node_modules/@seedprotocol/sdk/node_modules/drizzle-orm'),
    path.join(workspaceRoot, 'node_modules/drizzle-orm'),
  ]
  const found = candidates.find((c) => fs.existsSync(c))
  if (!found) {
    throw new Error(
      `Could not resolve drizzle-orm for Vite alias. Tried:\n${candidates.join('\n')}`,
    )
  }
  return found
}

export function createRendererResolveAliases(paths: RendererVitePaths): RendererAliasEntry[] {
  const { workspaceRoot, appRoot } = paths
  return [
    { find: '~', replacement: path.join(appRoot, 'src') },
    { find: 'drizzle-orm', replacement: resolveDrizzleOrmRoot(workspaceRoot) },
    { find: 'os', replacement: path.join(appRoot, 'src/shims/os-browserify.ts') },
    { find: 'node:os', replacement: path.join(appRoot, 'src/shims/os-browserify.ts') },
    // `rss-parser` → `xml2js` imports setImmediate from `timers`.
    { find: 'timers', replacement: path.join(appRoot, 'src/shims/timers-browser.ts') },
    { find: 'node:timers', replacement: path.join(appRoot, 'src/shims/timers-browser.ts') },
  ]
}

/** thirdweb Details wraps CopyIcon (a <button>) in IconButton (also a <button>). */
const THIRDWEB_NESTED_COPY_BUTTON_PATTERNS = [
  // ESM dist (Details.js)
  /_jsx\(IconButton,\s*\{\s*children:\s*_jsx\(CopyIcon,\s*\{\s*text:\s*activeAccount\?\.address\s*\|\|\s*""\s*,\s*tip:\s*locale\.copyAddress\s*\}\)\s*\}\)/g,
  // CJS dist (Details.js)
  /\(0,\s*jsx_runtime_1\.jsx\)\(buttons_js_1\.IconButton,\s*\{\s*children:\s*\(0,\s*jsx_runtime_1\.jsx\)\(CopyIcon_js_1\.CopyIcon,\s*\{\s*text:\s*activeAccount\?\.address\s*\|\|\s*""\s*,\s*tip:\s*locale\.copyAddress\s*\}\)\s*\}\)/g,
  // Vite optimizeDeps prebundle (import_jsx_runtime, often multiline; Vite 8's Rolldown
  // suffixes it per module, e.g. import_jsx_runtime$38)
  /\(0,\s*import_jsx_runtime(?:\$\d+)?\.jsx\)\(IconButton,\s*\{\s*children:\s*(\(0,\s*import_jsx_runtime(?:\$\d+)?\.jsx\)\(CopyIcon,\s*\{[\s\S]*?tip:\s*locale\.copyAddress[\s\S]*?\}\))\s*\}\)/g,
]

const THIRDWEB_NESTED_COPY_BUTTON_REPLACEMENTS = [
  '_jsx(CopyIcon, { text: activeAccount?.address || "", tip: locale.copyAddress })',
  '(0, jsx_runtime_1.jsx)(CopyIcon_js_1.CopyIcon, { text: activeAccount?.address || "", tip: locale.copyAddress })',
  '$1',
]

/**
 * The operator Hyper key must never reach a renderer bundle. `import.meta.env` read as a whole
 * object (helpers/chain.ts) inlines every `VITE_*` var, so refuse to start with the key set.
 * Electron main and the Node proxy read `SEED_GATEWAY_HYPER_KEY` instead.
 */
function noOperatorKeyPlugin(): Plugin {
  return {
    name: 'permapress:no-operator-key',
    configResolved(config) {
      if (config.env.VITE_SEED_GATEWAY_HYPER_KEY?.trim()) {
        throw new Error(
          'VITE_SEED_GATEWAY_HYPER_KEY is set, which would ship the operator key to the renderer. Use SEED_GATEWAY_HYPER_KEY (Electron main / seed-gateway-proxy) instead.',
        )
      }
    },
  }
}

export function createRendererPlugins(): PluginOption[] {
  const seedPlugins = seedVitePlugin({
    includeNodePolyfills: true,
  })
  const thirdwebNestedButtonFixPlugin: PluginOption = {
    name: 'permapress-thirdweb-nested-button-fix',
    enforce: 'pre',
    transform(code, id) {
      const isDetails =
        id.includes(`${path.sep}thirdweb${path.sep}`) &&
        (id.includes(`${path.sep}ConnectWallet${path.sep}Details`) ||
          id.includes('/ConnectWallet/Details'))
      // Prebundled thirdweb/react chunks inline Details; match those too.
      const nestedInCode =
        /IconButton[\s\S]{0,120}CopyIcon[\s\S]{0,120}locale\.copyAddress/.test(code)
      if (!isDetails && !nestedInCode) return null
      let transformed = code
      for (let i = 0; i < THIRDWEB_NESTED_COPY_BUTTON_PATTERNS.length; i++) {
        transformed = transformed.replace(
          THIRDWEB_NESTED_COPY_BUTTON_PATTERNS[i],
          THIRDWEB_NESTED_COPY_BUTTON_REPLACEMENTS[i],
        )
      }
      if (transformed === code) return null
      return { code: transformed, map: null }
    },
  }
  return [
    noOperatorKeyPlugin(),
    tailwindcss(),
    react(),
    ...seedPlugins,
    thirdwebNestedButtonFixPlugin,
  ]
}

export const rendererOptimizeDepsInclude = [
  // Preview's query must share the SDK's eas/arweave chunk, or it gets its own unconfigured
  // clients (0189). Seed's plugin dedupes these; listed so the first pass doesn't depend on
  // the plugin finding them from the root.
  '@seedprotocol/eas',
  '@seedprotocol/arweave',
  '@seedprotocol/query',
] as const
