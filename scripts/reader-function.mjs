/**
 * The built Reader function (`.vercel/output`), and serving it on a plain socket as Vercel does,
 * for `check-reader-ssr.mjs` and `check-reader-scope.mjs`. Run as a program it serves the handler
 * named by its argument on a free loopback port, and prints the port.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** The function under the output folder given, or wherever a build leaves it. Exits without one. */
export function findReaderFunction(output) {
  const candidates = output ? [output] : ['.vercel/output', 'apps/reader/.vercel/output']
  const funcDir = candidates
    .map((dir) => resolve(dir, 'functions/_render.func'))
    .find((dir) => existsSync(join(dir, '.vc-config.json')))
  if (!funcDir) {
    console.error(`No built Reader function under ${candidates.join(' or ')}. Run \`bun run build:reader\` first.`)
    process.exit(1)
  }
  const { handler, runtime } = JSON.parse(readFileSync(join(funcDir, '.vc-config.json'), 'utf8'))
  return { funcDir, handler: join(funcDir, handler), runtime }
}

export async function serveReaderFunction(handlerPath) {
  const { default: handler } = await import(pathToFileURL(handlerPath).href)
  // Vercel gives the handler a web Request at the address asked for. One that throws is a 500.
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `https://${req.headers.host}`)
      const answer = await handler.fetch(new Request(url, { method: req.method, headers: req.headers }))
      const body = Buffer.from(await answer.arrayBuffer())
      res.writeHead(answer.status, Object.fromEntries(answer.headers))
      res.end(body)
    } catch (error) {
      console.error(error)
      res.statusCode = 500
      res.end()
    }
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  return server
}

if (process.argv[1] === import.meta.filename) {
  const server = await serveReaderFunction(process.argv[2])
  process.stdout.write(`@@PORT@@${server.address().port}\n`)
}
