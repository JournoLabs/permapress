import { defineConfig, loadEnv } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import electron from 'vite-plugin-electron/simple'
import {
  createRendererPlugins,
  seedSdkVersion,
  createRendererResolveAliases,
  rendererOptimizeDepsInclude,
  twinPlugin,
} from '@permapress/vite-config'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(__dirname, '../..')
const appRoot = path.resolve(__dirname, '../../packages/app')

// vite-plugin-electron keeps the running Electron child here. Its electron-env.d.ts declares it,
// but also retypes import.meta.env, so it isn't loaded.
type ElectronProcess = typeof process & { electronApp?: import('node:child_process').ChildProcess }

// vite-plugin-electron starts Electron from Vite's `root`, which here is the renderer
// (packages/app). Start it from this app instead, where package.json `main` and electron live.
type Startup = (argv?: string[], options?: { cwd?: string }) => Promise<unknown>
const startElectron = async (startup: Startup) => {
  await startup(['.', '--no-sandbox'], { cwd: __dirname })
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceRoot, '')
  const port = parseInt(env.VITE_PORT || env.PORT || '5173', 10)
  const rendererPlugins = createRendererPlugins()
  const rendererAliases = createRendererResolveAliases({ workspaceRoot, appRoot })
  const optimizeInclude = [...rendererOptimizeDepsInclude]

  return {
    root: appRoot,
    // Same as web: resolve `VITE_*` from monorepo root `.env`.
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
      port,
      fs: {
        allow: [workspaceRoot, path.join(workspaceRoot, '../seed-protocol-sdk')],
      },
    },
    plugins: [
      twinPlugin({ workspaceRoot }),
      ...rendererPlugins,
      electron({
        main: {
          entry: 'electron/main.ts',
          onstart: ({ startup }) => startElectron(startup),
          vite: {
            root: __dirname,
            build: {
              outDir: 'dist-electron',
              // Holepunch / HyperDHT must load from node_modules at runtime (native-friendly).
              rolldownOptions: {
                external: [
                  '@seedprotocol/gateway-hyper',
                  /^@seedprotocol\/gateway-hyper\//,
                  'hyperdht',
                  /^hyperdht\//,
                  'udx-native',
                  /^udx-native\//,
                  'sodium-native',
                  /^sodium-native\//,
                  'hypercore-id-encoding',
                  'b4a',
                ],
              },
              rollupOptions: {
                external: [
                  '@seedprotocol/gateway-hyper',
                  /^@seedprotocol\/gateway-hyper\//,
                  'hyperdht',
                  /^hyperdht\//,
                  'udx-native',
                  /^udx-native\//,
                  'sodium-native',
                  /^sodium-native\//,
                  'hypercore-id-encoding',
                  'b4a',
                ],
              },
            },
            resolve: {
              // Resolve workspace root deps from Electron main.
              preserveSymlinks: true,
            },
          },
        },
        preload: {
          input: 'electron/preload.ts',
          // Reload the window once Electron is up; the default would start it from the wrong root.
          onstart: ({ startup, reload }) => ((process as ElectronProcess).electronApp ? reload() : startElectron(startup)),
          vite: {
            root: __dirname,
            build: {
              outDir: 'dist-electron',
            },
          },
        },
        // No `renderer`: the renderer has no Node integration and reaches Electron only through
        // the preload bridge. vite-plugin-electron-renderer 1.x externalises Node builtins, which
        // would bypass the browser polyfills.
      }),
    ],
    build: {
      outDir: path.join(__dirname, 'dist'),
      emptyOutDir: true,
    },
  }
})
