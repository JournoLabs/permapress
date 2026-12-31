/**
 * The built Reader function (`.vercel/output`), and serving it on a plain socket as Vercel does,
 * for `check-reader-ssr.mjs` and `check-reader-scope.mjs`. Run as a program it serves the handler
 * named by its argument on a free loopback port, and prints the port.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { join, resolve, sep } from 'node:path'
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

/** Whether a file is a binary for x64 Linux: an ELF header naming that machine. */
function isLinuxX64(file) {
  const header = readFileSync(file).subarray(0, 20)
  return header.length === 20 && header.readUInt32BE(0) === 0x7f454c46 && header.readUInt16LE(18) === 0x3e
}

/**
 * The native packages Vercel's x64 Linux needs that the function doesn't have. A package with a
 * native binary lists one optional dependency per platform, and an install takes only those of the
 * machine it runs on, so a function built on a Mac loads there and throws on Vercel.
 */
export function missingLinuxBinaries(funcDir) {
  const root = realpathSync(funcDir)
  const missing = new Set()
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/(?:^|[\\/])node_modules[\\/].*package\.json$/.test(file)) continue
    // Where the package is, not a link to it: its platforms' packages are installed beside it.
    const manifest = realpathSync(join(root, file))
    const { optionalDependencies = {} } = JSON.parse(readFileSync(manifest, 'utf8'))
    for (const name of Object.keys(optionalDependencies)) {
      if (!/linux-x64(?:-gnu)?$/.test(name)) continue
      const dir = createRequire(manifest)
        .resolve.paths(name)
        .filter((path) => path.startsWith(root + sep))
        .map((path) => join(path, name))
        .find((path) => existsSync(path))
      const binaries = dir ? readdirSync(dir).filter((entry) => entry.endsWith('.node')) : []
      if (!binaries.some((entry) => isLinuxX64(join(dir, entry)))) missing.add(name)
    }
  }
  return [...missing].sort()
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
