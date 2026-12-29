/**
 * Prints the files the Node build needs to run, one to a line, as paths from the repository root:
 * what its entry points load, the links under `node_modules` that lead to them, and all of `dist`.
 * The image's build copies that list (`deploy/self-host/Dockerfile`). Run from the root, after
 * `READER_ADAPTER=node bun run build`.
 */
import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { nodeFileTrace } from '@vercel/nft'

const root = process.cwd()
const app = import.meta.dirname

const { fileList } = await nodeFileTrace(
  ['dist/server/entry.mjs', 'server.mjs', 'site-settings.mjs', 'cache-sweep.mjs'].map((path) => join(app, path)),
  { base: root, processCwd: app },
)

// The browser's files are read from disk, so nothing imports them.
for (const found of readdirSync(join(app, 'dist'), { recursive: true, withFileTypes: true })) {
  if (!found.isDirectory()) fileList.add(relative(root, join(found.parentPath, found.name)))
}

process.stdout.write(`${[...fileList].sort().join('\n')}\n`)
