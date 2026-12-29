import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig, passthroughImageService } from 'astro/config'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import vercel from '@astrojs/vercel'
import { ownServer } from './own-server.mjs'
import { siteSettingsBuild } from './site-settings.mjs'
import { themeVersion } from './theme-version.mjs'

const { READER_ADAPTER } = process.env
if (READER_ADAPTER !== undefined && READER_ADAPTER !== 'node') {
  throw new Error(`READER_ADAPTER is "${READER_ADAPTER}". Write node, or leave it out to build for Vercel.`)
}
/** Null for the Vercel build. */
const own = READER_ADAPTER === 'node' ? ownServer(process.env) : null

/**
 * Names the function's runtime. The adapter names the one that ran the build, which is Bun here
 * and whatever Node a machine has otherwise, and it takes no option for this. Astro runs the
 * adapter's `astro:build:done` before any integration's, so the file is there to rewrite.
 */
const FUNCTION_RUNTIME = 'nodejs22.x'
const functionRuntime = {
  name: 'function-runtime',
  hooks: {
    'astro:build:done': async () => {
      const file = fileURLToPath(new URL('.vercel/output/functions/_render.func/.vc-config.json', import.meta.url))
      const config = JSON.parse(await readFile(file, 'utf8'))
      await writeFile(file, JSON.stringify({ ...config, runtime: FUNCTION_RUNTIME }, null, '\t'))
    },
  },
}

/**
 * Packages a build puts in the function's own files, because Vercel's Node can't load them from
 * node_modules. `bun run check:reader-ssr` finds the next one.
 *
 * `sanitize-html` is CJS and `require()`s `htmlparser2`, ESM-only from v12. Vercel's runtime refuses
 * require(esm), so left external it crashes every route that renders Seed data. Bundled, Vite
 * rewrites the require as an import. That inlines what it depends on, and two of those would then
 * resolve from the chunk, not from the package that asked: `nanoid` to the hoisted nanoid 6
 * (ESM, no default) instead of postcss's nanoid 3, and `dayjs` to a require of a package the
 * function doesn't have.
 *
 * Builds only. In dev, Bun and Node load all three as they are. Bundled there, Vite would run
 * their CJS as ESM (`require is not defined`) unless `ssr.optimizeDeps` pre-bundled them, and with
 * that set, a dev server started on an empty cache serves pages without styles or scripts.
 */
const bundledInBuilds = {
  name: 'bundled-in-builds',
  apply: 'build',
  config: () => ({ ssr: { noExternal: ['sanitize-html', 'nanoid', 'dayjs'] } }),
}

export default defineConfig({
  output: 'server',
  // Seconds. The project's default is 15, and a cold /posts (and /network, which reads the same
  // directory) runs past it, so Vercel cut the page off with a 504 or a truncated 200.
  // scripts/smoke-public-pages.mjs waits longer than this.
  adapter: own ? own.adapter : vercel({ maxDuration: 60 }),
  ...(own && { publicDir: own.publicDir }),
  // Built assets under their own folder, so they never share a path with another app's `/_astro`
  // on the same domain.
  build: { assets: '_reader' },
  // No page uses Astro's images, but its `/_image` route is in every server build. This service
  // hands a file back as it is, so the route never decodes one.
  image: { service: passthroughImageService() },
  // Astro's default, 'jsx', drops the space between inline elements written on separate lines.
  compressHTML: true,
  // A Vercel build records the site's settings, and fails without them (`src/lib/siteConfig.ts`).
  // The Node build records none: its server reads them as it starts.
  integrations: [react(), ...(own ? [own.integration] : [siteSettingsBuild(process.env), functionRuntime])],
  vite: {
    plugins: [tailwindcss(), bundledInBuilds],
    // The share card's renderer (0206) loads a native binary, which the dep optimizer can't read.
    optimizeDeps: {
      exclude: ['@resvg/resvg-js'],
    },
    // Read at config load: in dev, restart to pick up a typesetting change.
    define: {
      'import.meta.env.THEME_VERSION': JSON.stringify(themeVersion()),
      ...own?.define,
    },
  },
})
