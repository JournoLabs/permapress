import { expect, test } from 'bun:test'
import { join } from 'node:path'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])
const POST = '/a-title-12345678/a-post-12345678'
const PUBLICATION = '/a-title-12345678'
const IDENTITY = '/identities/a-person-12345678'

/** Runs the check against a Reader whose pages all render, with its share images answered by `og`. */
async function smoke(og: (path: string) => Response) {
  const page = (body: string, image = '') =>
    new Response(`<!doctype html><html><head>${image}</head><body>${body}</body></html>`)
  // The site's own domain, as every deployment names it.
  const image = (path: string) => `<meta property="og:image" content="https://permapress.xyz${path}" />`
  const pages: Record<string, () => Response> = {
    '/network': () => page(''),
    '/posts': () => page(`<a href="${POST}">`),
    '/publications': () => page(`<a href="${PUBLICATION}">`),
    '/identities': () => page(`<a href="${IDENTITY}">`),
    [POST]: () => page(''),
    [PUBLICATION]: () => page('', image('/og/t/publications/a.png')),
    [IDENTITY]: () => page('', image('/og/t/identities/a.png')),
  }
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: (req) => {
      const { pathname } = new URL(req.url)
      return pathname.startsWith('/og/') ? og(pathname) : (pages[pathname]?.() ?? new Response(null, { status: 404 }))
    },
  })
  try {
    const run = Bun.spawn(['node', join(import.meta.dir, 'smoke-public-pages.mjs'), `http://127.0.0.1:${server.port}`], {
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const err = await new Response(run.stderr).text()
    return { code: await run.exited, err }
  } finally {
    await server.stop(true)
  }
}

test('passes when the pages and their share images render', async () => {
  expect(await smoke(() => new Response(PNG))).toEqual({ code: 0, err: '' })
})

test('fails when every page renders but a share image does not', async () => {
  const run = await smoke((path) => (path.includes('identities') ? new Response(null, { status: 404 }) : new Response(PNG)))
  expect(run.code).toBe(1)
  expect(run.err).toContain(`/og/t/identities/a.png: 404, the share image of ${IDENTITY}`)
  expect(run.err).not.toContain('/og/t/publications')
})

test('fails when a share image is a 200 that is not a PNG', async () => {
  const run = await smoke(() => new Response('Internal server error'))
  expect(run.code).toBe(1)
  expect(run.err).toContain('/og/t/publications/a.png: 200, but not a PNG')
})
