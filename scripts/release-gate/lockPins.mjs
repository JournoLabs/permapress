/**
 * Readers for the @seedprotocol/* resolutions in a lockfile. No dependencies, so
 * `seed-sdk:check` can import them in CI before `bun install`.
 */

/** `{ name, version, integrity }` for every distinct @seedprotocol/* resolution in bun.lock. */
export function readSeedPins(lockText) {
  // bun.lock is JSON with trailing commas.
  const lock = JSON.parse(lockText.replace(/,(\s*[}\]])/g, '$1'))
  const pins = new Map()
  for (const entry of Object.values(lock.packages ?? {})) {
    const spec = entry[0]
    if (typeof spec !== 'string' || !spec.startsWith('@seedprotocol/')) continue
    const at = spec.indexOf('@', 1)
    const name = spec.slice(0, at)
    const version = spec.slice(at + 1)
    const integrity = entry.find((v) => typeof v === 'string' && v.startsWith('sha512-')) ?? null
    pins.set(`${name}@${version}`, { name, version, integrity })
  }
  return [...pins.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * The same, from an npm package-lock.json (v2/v3). A link or local tarball keeps its path as the version.
 * The name is the last path segment, so a dependency nested under a Seed package
 * (`node_modules/@seedprotocol/eas/node_modules/undici`) isn't read as a Seed package.
 */
export function readNpmSeedPins(lockText) {
  const lock = JSON.parse(lockText)
  const pins = new Map()
  for (const [path, entry] of Object.entries(lock.packages ?? {})) {
    const at = path.lastIndexOf('node_modules/')
    if (at === -1) continue
    const name = path.slice(at + 'node_modules/'.length)
    if (!name.startsWith('@seedprotocol/')) continue
    const version = entry.link
      ? `link:${entry.resolved}`
      : entry.resolved?.startsWith('file:')
        ? entry.resolved
        : entry.version
    pins.set(`${name}@${version}`, { name, version, integrity: entry.integrity ?? null })
  }
  return [...pins.values()].sort((a, b) => a.name.localeCompare(b.name))
}
