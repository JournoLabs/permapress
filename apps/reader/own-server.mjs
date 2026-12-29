/**
 * What the Node build (`READER_ADAPTER=node`) puts in the Astro config, for a site on its owner's
 * own server.
 */
import node from '@astrojs/node'

/** @param {Record<string, string | undefined>} env */
export function ownServer(env) {
  const build = { version: env.READER_VERSION || 'dev', commit: env.READER_COMMIT || 'dev' }
  return {
    adapter: node({ mode: 'standalone' }),
    // The files in `public` are permapress.xyz's.
    publicDir: './public-own',
    integration: {
      name: 'permapress:own-server',
      hooks: {
        'astro:config:setup': ({ injectRoute, addMiddleware, updateConfig }) => {
          // The adapter's `send` is bundled and would `require()` this from the chunk, where the
          // files `trace.mjs` lists don't have it.
          updateConfig({ vite: { ssr: { noExternal: ['debug'] } } })
          injectRoute({ pattern: '/health', entrypoint: './src/server/health.ts' })
          addMiddleware({ entrypoint: new URL('./src/server/redirectCache.ts', import.meta.url), order: 'pre' })
        },
      },
    },
    // Not named after either variable: Astro would read `import.meta.env.X` from the server's
    // environment when the build's has an `X`.
    define: { 'import.meta.env.OWN_SERVER_BUILD': JSON.stringify(build) },
  }
}
