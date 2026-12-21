#!/usr/bin/env bun
/**
 * Toggle local @seedprotocol packages via Bun link:.
 *
 *   bun scripts/seed-sdk-local.mjs link              # build sibling SDK, rewrite deps, bun install
 *   bun scripts/seed-sdk-local.mjs unlink [version]  # pin every @seedprotocol dep to one version
 *   bun scripts/seed-sdk-local.mjs check             # exit 1 on a link:@seedprotocol dep, specs that
 *                                                    # differ, or a bun.lock resolving one at two versions
 *   bun scripts/seed-sdk-local.mjs set <version>     # `unlink <version>` here and in permapress-api
 *
 * Managed deps are discovered, not listed: every @seedprotocol/* entry in any
 * tracked package.json. `unlink` without a version asks whether to restore the
 * previously pinned version or move to the latest one published on npm.
 *
 * `set` finds permapress-api at PERMAPRESS_API_DIR, else ../permapress-api, and
 * runs its own scripts/seed-sdk-local.mjs there, which pins the sidecars with npm.
 * It does not rebuild the sidecar images.
 *
 * SEED_SDK_DIR overrides where the SDK checkout is (default: a sibling of this repo), e.g.
 * from a git worktree, whose parent is not the repo's.
 */

import { execSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { readSeedPins } from './release-gate/lockPins.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = join(__dirname, '..')
const sdkRoot = process.env.SEED_SDK_DIR
  ? resolve(process.env.SEED_SDK_DIR)
  : join(rootDir, '../seed-protocol-sdk')
const snapshotPath = join(rootDir, '.local/seed-sdk-deps.json')
const apiRoot = process.env.PERMAPRESS_API_DIR
  ? resolve(process.env.PERMAPRESS_API_DIR)
  : join(rootDir, '../permapress-api')

const SCOPE = '@seedprotocol/'
const LINK_PREFIX = `link:${SCOPE}`
const DEP_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies']
const REGISTRY = 'https://registry.npmjs.org'

function run(command, cwd = rootDir) {
  execSync(command, { stdio: 'inherit', cwd, env: process.env })
}

function readJson(absPath) {
  return JSON.parse(readFileSync(absPath, 'utf8'))
}

function writeJson(absPath, data) {
  writeFileSync(absPath, `${JSON.stringify(data, null, 2)}\n`)
}

function isLink(value) {
  return String(value).startsWith(LINK_PREFIX)
}

/** Every tracked package.json in the repo, relative to rootDir. */
function packageJsonPaths() {
  return execSync("git ls-files -- package.json '**/package.json'", {
    cwd: rootDir,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean)
}

/**
 * Every @seedprotocol dep in every package.json.
 * @returns {Array<{ file: string, pkg: string, value: string }>}
 */
function findSeedDeps() {
  const hits = []
  for (const file of packageJsonPaths()) {
    const abs = join(rootDir, file)
    if (!existsSync(abs)) continue
    const pkg = readJson(abs)
    for (const section of DEP_SECTIONS) {
      for (const [name, value] of Object.entries(pkg[section] ?? {})) {
        if (name.startsWith(SCOPE) && typeof value === 'string') {
          hits.push({ file, pkg: name, value })
        }
      }
    }
  }
  return hits
}

/** Map of @seedprotocol package name → directory under the sibling SDK. */
function sdkPackageDirs() {
  /** @type {Map<string, string>} */
  const out = new Map()
  const packagesDir = join(sdkRoot, 'packages')
  for (const dir of readdirSync(packagesDir)) {
    const manifest = join(packagesDir, dir, 'package.json')
    if (!existsSync(manifest)) continue
    const { name } = readJson(manifest)
    if (typeof name === 'string') out.set(name, join(packagesDir, dir))
  }
  return out
}

function loadSnapshot() {
  if (!existsSync(snapshotPath)) return null
  return readJson(snapshotPath)
}

function saveSnapshot(snapshot) {
  mkdirSync(dirname(snapshotPath), { recursive: true })
  writeJson(snapshotPath, snapshot)
}

/**
 * Record current non-link values. Already-linked deps keep whatever the
 * snapshot held, so running `link` twice doesn't lose the pinned version.
 */
function snapshotCurrentVersions() {
  /** @type {Record<string, Record<string, string>>} */
  const next = loadSnapshot() ?? {}
  for (const { file, pkg, value } of findSeedDeps()) {
    if (isLink(value)) continue
    next[file] = { ...next[file], [pkg]: value }
  }
  saveSnapshot(next)
  return next
}

function versionsFromGitHead() {
  /** @type {Record<string, Record<string, string>>} */
  const out = {}
  for (const file of packageJsonPaths()) {
    let pkg
    try {
      pkg = JSON.parse(
        execSync(`git show HEAD:${file}`, {
          cwd: rootDir,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        }),
      )
    } catch {
      continue // file may not exist at HEAD
    }
    for (const section of DEP_SECTIONS) {
      for (const [name, value] of Object.entries(pkg[section] ?? {})) {
        if (!name.startsWith(SCOPE) || typeof value !== 'string') continue
        if (isLink(value)) continue
        out[file] = { ...out[file], [name]: value }
      }
    }
  }
  return out
}

/**
 * The version the repo was pinned to before linking: current file value if it
 * isn't a link, else the snapshot, else git HEAD. If they disagree, the most
 * common one wins.
 */
function previousVersion(deps) {
  const snapshot = loadSnapshot() ?? {}
  const fromGit = versionsFromGitHead()
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const { file, pkg, value } of deps) {
    const version = isLink(value)
      ? (snapshot[file]?.[pkg] ?? fromGit[file]?.[pkg])
      : value
    if (!version || isLink(version)) continue
    counts.set(version, (counts.get(version) ?? 0) + 1)
  }
  if (counts.size > 1) {
    console.log(
      `[seed-sdk] Previous versions are mixed: ${[...counts.keys()].join(', ')}`,
    )
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

async function fetchPackument(name) {
  const res = await fetch(`${REGISTRY}/${name.replace('/', '%2F')}`, {
    headers: { accept: 'application/vnd.npm.install-v1+json' },
  })
  if (!res.ok) throw new Error(`${name}: npm registry returned ${res.status}`)
  return res.json()
}

/**
 * Latest version every package has published. The packages release in
 * lockstep, so this is normally just `latest` on each.
 */
function latestCommonVersion(packuments) {
  const latest = new Set(packuments.map((p) => p['dist-tags']?.latest))
  if (latest.size === 1) return [...latest][0]
  // Out of step: pick the highest `latest` that every package actually has.
  const candidates = [...latest]
    .filter((v) => v && packuments.every((p) => p.versions?.[v]))
    .sort(Bun.semver.order)
  return candidates.at(-1) ?? null
}

async function chooseVersion(previous, latest) {
  const options = []
  if (previous) options.push({ label: `previous (${previous})`, version: previous })
  if (latest && latest !== previous) {
    options.push({ label: `latest on npm (${latest})`, version: latest })
  }
  if (previous && previous === latest) {
    options[0].label = `previous, also latest on npm (${previous})`
  }
  if (options.length === 0) return null
  if (!process.stdin.isTTY) {
    console.log(`[seed-sdk] Not a TTY; using ${options[0].label}`)
    return options[0].version
  }

  console.log('[seed-sdk] Pin @seedprotocol packages to which version?')
  options.forEach((o, i) => console.log(`  ${i + 1}) ${o.label}`))
  console.log('  …or type a version')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    for (;;) {
      const answer = (await rl.question('> [1] ')).trim()
      if (answer === '') return options[0].version
      const index = Number(answer)
      if (Number.isInteger(index) && options[index - 1]) {
        return options[index - 1].version
      }
      if (/^v?\d+\.\d+\.\d+/.test(answer)) return answer.replace(/^v/, '')
      console.log('  Enter a number from the list or a version like 0.7.1')
    }
  } finally {
    rl.close()
  }
}

function setDeps(file, values) {
  const abs = join(rootDir, file)
  const pkg = readJson(abs)
  for (const section of DEP_SECTIONS) {
    for (const name of Object.keys(pkg[section] ?? {})) {
      if (name in values) pkg[section][name] = values[name]
    }
  }
  writeJson(abs, pkg)
}

/**
 * Every non-link @seedprotocol spec must be the same string: two versions in the
 * page give two client registries, and the unconfigured one falls back to its
 * defaults without an error. Links are left to the link check.
 * @param {Array<{ file: string, pkg: string, value: string }>} deps
 * @returns {Map<string, Array<{ file: string, pkg: string }>>} spec → deps, empty when they agree
 */
export function specMismatches(deps) {
  /** @type {Map<string, Array<{ file: string, pkg: string }>>} */
  const bySpec = new Map()
  for (const { file, pkg, value } of deps) {
    if (isLink(value)) continue
    bySpec.set(value, [...(bySpec.get(value) ?? []), { file, pkg }])
  }
  return bySpec.size > 1 ? bySpec : new Map()
}

/**
 * Packages bun.lock resolves at more than one version (links aside).
 * @param {Array<{ name: string, version: string }>} pins from readSeedPins
 * @returns {Map<string, string[]>} name → versions
 */
export function lockMismatches(pins) {
  /** @type {Map<string, Set<string>>} */
  const byName = new Map()
  for (const { name, version } of pins) {
    if (version.startsWith('link:')) continue
    byName.set(name, (byName.get(name) ?? new Set()).add(version))
  }
  return new Map(
    [...byName].filter(([, versions]) => versions.size > 1).map(([name, versions]) => [name, [...versions].sort()]),
  )
}

function cmdCheck() {
  const deps = findSeedDeps()
  let failed = false

  const links = deps.filter((dep) => isLink(dep.value))
  if (links.length > 0) {
    failed = true
    console.error('[seed-sdk] Found link:@seedprotocol deps (run: bun run seed-sdk:unlink):')
    for (const hit of links) console.error(`  ${hit.file}: ${hit.pkg} = ${hit.value}`)
  }

  const specs = specMismatches(deps)
  if (specs.size > 0) {
    failed = true
    console.error('[seed-sdk] @seedprotocol specs differ; pin them together with bun run seed-sdk:set <version>:')
    for (const [spec, hits] of specs) {
      console.error(`  ${spec}: ${hits.map((h) => `${h.file} ${h.pkg}`).join(', ')}`)
    }
  }

  const resolved = lockMismatches(readSeedPins(readFileSync(join(rootDir, 'bun.lock'), 'utf8')))
  if (resolved.size > 0) {
    failed = true
    console.error('[seed-sdk] bun.lock resolves @seedprotocol packages at more than one version:')
    for (const [name, versions] of resolved) console.error(`  ${name}: ${versions.join(', ')}`)
  }

  if (failed) process.exit(1)
  console.log('[seed-sdk] OK: no links, one spec, one resolved version per package')
}

function cmdLink() {
  if (!existsSync(sdkRoot)) {
    console.error(
      `[seed-sdk] Expected sibling SDK at ${relative(rootDir, sdkRoot) || '../seed-protocol-sdk'}`,
    )
    process.exit(1)
  }

  const deps = findSeedDeps()
  const names = [...new Set(deps.map((d) => d.pkg))].sort()
  const dirs = sdkPackageDirs()
  const missing = names.filter((name) => !dirs.has(name))
  if (missing.length > 0) {
    console.error(`[seed-sdk] Not in ../seed-protocol-sdk/packages: ${missing.join(', ')}`)
    process.exit(1)
  }

  console.log('[seed-sdk] Snapshotting current @seedprotocol versions…')
  snapshotCurrentVersions()

  console.log('[seed-sdk] Building sibling SDK (build:all -f)…')
  run('bun run build:all -f', sdkRoot)

  for (const name of names) {
    console.log(`[seed-sdk] bun link in ${relative(sdkRoot, dirs.get(name))}`)
    run('bun link', dirs.get(name))
  }

  console.log('[seed-sdk] Rewriting package.json deps to link:…')
  const linkValues = Object.fromEntries(names.map((n) => [n, `link:${n}`]))
  for (const file of new Set(deps.map((d) => d.file))) setDeps(file, linkValues)

  console.log('[seed-sdk] bun install…')
  run('bun install')

  console.log('')
  console.log('⚠  local @seedprotocol link: active')
  console.log('   Run `bun run seed-sdk:unlink` before committing or pushing to main.')
  console.log('')
}

async function cmdUnlink(requested) {
  const deps = findSeedDeps()
  if (deps.length === 0) {
    console.error('[seed-sdk] No @seedprotocol deps found in any package.json')
    process.exit(1)
  }
  const names = [...new Set(deps.map((d) => d.pkg))].sort()

  let packuments
  try {
    packuments = await Promise.all(names.map(fetchPackument))
  } catch (error) {
    console.error(`[seed-sdk] Could not reach npm: ${error.message}`)
    if (!requested) process.exit(1)
  }

  let version = requested?.replace(/^v/, '')
  if (!version) {
    const previous = previousVersion(deps)
    const latest = latestCommonVersion(packuments)
    version = await chooseVersion(previous, latest)
    if (!version) {
      console.error('[seed-sdk] No previous or latest version found; pass one explicitly')
      process.exit(1)
    }
  }

  if (packuments) {
    const unpublished = names.filter((_, i) => !packuments[i].versions?.[version])
    if (unpublished.length > 0) {
      console.error(
        `[seed-sdk] ${version} is not published for: ${unpublished.join(', ')}`,
      )
      process.exit(1)
    }
  }

  console.log(`[seed-sdk] Pinning ${names.length} @seedprotocol packages to ${version}…`)
  const values = Object.fromEntries(names.map((n) => [n, version]))
  for (const file of new Set(deps.map((d) => d.file))) {
    setDeps(file, values)
    console.log(`  ${file}`)
  }

  console.log('[seed-sdk] bun install…')
  run('bun install')
  console.log(`[seed-sdk] @seedprotocol packages pinned to ${version}`)
}

async function cmdSet(requested) {
  if (!/^v?\d+\.\d+\.\d+/.test(requested ?? '')) {
    console.error('[seed-sdk] Usage: bun run seed-sdk:set <version>, e.g. 0.7.5')
    process.exit(1)
  }
  const apiScript = join(apiRoot, 'scripts/seed-sdk-local.mjs')
  if (!existsSync(apiScript)) {
    console.error(`[seed-sdk] No permapress-api at ${apiRoot}; set PERMAPRESS_API_DIR`)
    process.exit(1)
  }
  const version = requested.replace(/^v/, '')

  await cmdUnlink(version)
  console.log(`[seed-sdk] permapress-api (${apiRoot})…`)
  run(`node scripts/seed-sdk-local.mjs unlink ${version}`, apiRoot)

  console.log('')
  console.log(`[seed-sdk] Both repos pinned to ${version}. Rebuild the sidecars from permapress-api:`)
  console.log('   docker compose build feed-ingest feed-publish seed-gateway-proxy')
  console.log('   docker compose up -d --force-recreate feed-ingest feed-publish seed-gateway-proxy')
}

if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2)
  if (cmd === 'link') cmdLink()
  else if (cmd === 'unlink') await cmdUnlink(arg)
  else if (cmd === 'check') cmdCheck()
  else if (cmd === 'set') await cmdSet(arg)
  else {
    console.error('Usage: bun scripts/seed-sdk-local.mjs <link|unlink [version]|check|set <version>>')
    process.exit(1)
  }
}
