import { defineConfig, passthroughImageService } from 'astro/config'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import vercel from '@astrojs/vercel'
import { themeVersion } from './theme-version.mjs'

export default defineConfig({
  output: 'server',
  // Seconds. The project's default is 15, and a cold /posts (and /network, which reads the same
  // directory) runs past it, so Vercel cut the page off with a 504 or a truncated 200.
  // scripts/smoke-public-pages.mjs waits longer than this.
  adapter: vercel({ maxDuration: 60 }),
  site: 'https://permapress.xyz',
  // Built assets under their own folder, so they never share a path with another app's `/_astro`
  // on the same domain.
  build: { assets: '_reader' },
  // No page uses Astro's images, but its `/_image` route is in every server build. This service
  // hands a file back as it is, so the route never decodes one.
  image: { service: passthroughImageService() },
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      exclude: ['@resvg/resvg-js'],
    },
    // Read at config load: in dev, restart to pick up a typesetting change.
    define: {
      'import.meta.env.THEME_VERSION': JSON.stringify(themeVersion()),
    },
    ssr: {
      // Vercel runs Node (nodejs22.x), not Bun. Node's ESM loader cannot resolve
      // named exports from CJS `pluralize` that `@seedprotocol/query`
      // imports — leaving those packages external crashes every Seed-backed SSR
      // route (/publications, /posts, /identities, /[pub], …). Bundle them so
      // Vite rewrites the CJS interop for the whole public web tier.
      //
      // Vite 8's SSR module runner evaluates raw UMD with `this === undefined`,
      // so `noExternal` alone is not enough — pre-bundle these CJS deps for SSR.
      //
      // `sanitize-html` is CJS and `require()`s `htmlparser2`, ESM-only from v12.
      // Vercel's runtime refuses require(esm), so left external it crashes every
      // route that renders Seed data. Bundled, Vite rewrites the require as an import.
      // In dev, noExternal hands its raw CJS to the module runner (`require is not
      // defined` on every page), so it is pre-bundled below as well.
      // That inlines its `postcss` too, whose `nanoid/non-secure` would then resolve from
      // the chunk to the hoisted nanoid 6 (ESM, no default) instead of postcss's nanoid 3,
      // so bundle `nanoid` as well. `bun run check:reader-ssr` catches the next one.
      noExternal: [
        '@permapress/imprint',
        '@permapress/reader-ui',
        '@seedprotocol/query',
        '@seedprotocol/eas',
        '@seedprotocol/arweave',
        'pluralize',
        'graphql-request',
        'sanitize-html',
        'nanoid',
      ],
      // The share card's renderer (0206) loads a native binary for the platform, so it stays
      // external, out of the bundle and the dep optimizer.
      external: ['@resvg/resvg-js'],
      optimizeDeps: {
        include: ['pluralize', 'graphql-request', 'sanitize-html'],
        exclude: ['@resvg/resvg-js'],
      },
    },
  },
})
