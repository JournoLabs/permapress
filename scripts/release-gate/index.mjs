#!/usr/bin/env node
/**
 * Release gate (decisions 0171, 0172). Decides whether this checkout may deploy to one environment.
 *
 *   node scripts/release-gate/index.mjs --env staging|production [--api-origin URL]
 *     [--root DIR] [--lockfile PATH]...
 *
 * --root is the checkout to judge (default: this one). --lockfile, relative to it, may repeat and
 * may be bun.lock or an npm package-lock.json (default: bun.lock). permapress-api runs this from
 * ../permapress against its sidecar lockfiles.
 *
 * Exit 0: ready. Exit 2: parked, a requirement isn't live yet (a later run may pass).
 * Exit 1: failed, a human has to change something (re-pin, fix a lockfile).
 *
 * Seed: every @seedprotocol/* in the lockfiles has npm provenance, verified with Sigstore, signed by
 * JournoLabs/seed-protocol-sdk's release.yml, for the exact bytes in our lockfile. Staging accepts
 * any SDK branch; production needs the commit on SDK main.
 * Runtime: every capability in deploy-requires.json (if the root has one) is listed by the API's /health.
 *
 * Runs on Node, not Bun: Sigstore's TUF root check fails under Bun.
 */

import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { createVerifier } from 'sigstore'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

export const SDK_REPO = 'JournoLabs/seed-protocol-sdk'
const SDK_REPO_URI = `https://github.com/${SDK_REPO}`
const SDK_WORKFLOW_PREFIX = `${SDK_REPO_URI}/.github/workflows/release.yml@`
const GITHUB_ACTIONS_ISSUER = 'https://token.actions.githubusercontent.com'
const SLSA_PROVENANCE_V1 = 'https://slsa.dev/provenance/v1'

// Fulcio certificate extensions (v2, DER UTF8String values).
const OID_ISSUER = '1.3.6.1.4.1.57264.1.8'
const OID_BUILD_SIGNER_URI = '1.3.6.1.4.1.57264.1.9'
const OID_SOURCE_REPO_URI = '1.3.6.1.4.1.57264.1.12'
const OID_SOURCE_REPO_DIGEST = '1.3.6.1.4.1.57264.1.13'
const OID_SOURCE_REPO_REF = '1.3.6.1.4.1.57264.1.14'

// ---------------------------------------------------------------------------------------------
// Inputs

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

export function readDeployRequires(text) {
  const requires = JSON.parse(text)
  return { api: Array.isArray(requires.api) ? requires.api : [] }
}

// ---------------------------------------------------------------------------------------------
// HTTP

async function fetchJson(url, { headers = {}, allow404 = false } = {}) {
  for (let attempt = 1; ; attempt++) {
    let res
    try {
      res = await fetch(url, { headers })
    } catch (err) {
      if (attempt >= 3) throw err
      await new Promise((r) => setTimeout(r, 1000 * attempt))
      continue
    }
    if (res.status === 404 && allow404) return null
    if (res.ok) return res.json()
    if (attempt >= 3 || res.status < 500) {
      throw new Error(`${url}: HTTP ${res.status}`)
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt))
  }
}

function github(path, opts = {}) {
  const headers = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  return fetchJson(`https://api.github.com${path}`, { ...opts, headers })
}

const npmPath = (name) => name.replace('/', '%2f')

// ---------------------------------------------------------------------------------------------
// Provenance

/** A DER UTF8String (or IA5String) extension value as text. */
export function derString(bytes) {
  const buf = Buffer.from(bytes)
  if (buf[0] !== 0x0c && buf[0] !== 0x16) return buf.toString('utf8')
  let len = buf[1]
  let offset = 2
  if (len & 0x80) {
    const n = len & 0x7f
    len = 0
    for (let i = 0; i < n; i++) len = (len << 8) | buf[2 + i]
    offset = 2 + n
  }
  return buf.subarray(offset, offset + len).toString('utf8')
}

function certExtensions(signer) {
  const out = {}
  for (const { oid, value } of signer.identity?.oids ?? []) {
    out[oid.id.join('.')] = derString(value)
  }
  return out
}

const purl = (name, version) => `pkg:npm/${name.replace('@', '%40')}@${version}`

let verifierPromise
const getVerifier = () => (verifierPromise ??= createVerifier({}))

/**
 * Verifies a pin's npm provenance and returns where it was built.
 * `{ ok: true, commit, ref }` or `{ ok: false, reason }`.
 */
export async function verifyProvenance(pin, { expectRepoUri = SDK_REPO_URI, expectWorkflowPrefix = SDK_WORKFLOW_PREFIX } = {}) {
  if (['link:', 'workspace:', 'file:'].some((p) => pin.version.startsWith(p))) {
    return { ok: false, reason: `resolves to ${pin.version}, not a published version` }
  }
  if (!pin.integrity) return { ok: false, reason: 'no integrity in the lockfile' }

  const doc = await fetchJson(
    `https://registry.npmjs.org/-/npm/v1/attestations/${npmPath(pin.name)}@${pin.version}`,
    { allow404: true },
  )
  const provenance = doc?.attestations?.find((a) => a.predicateType === SLSA_PROVENANCE_V1)
  if (!provenance) return { ok: false, reason: 'published without provenance' }

  let signer
  try {
    signer = await (await getVerifier()).verify(provenance.bundle)
  } catch (err) {
    return { ok: false, reason: `provenance does not verify: ${err.message}` }
  }

  const ext = certExtensions(signer)
  if (ext[OID_ISSUER] !== GITHUB_ACTIONS_ISSUER) {
    return { ok: false, reason: `signed by issuer ${ext[OID_ISSUER] ?? 'unknown'}` }
  }
  if (ext[OID_SOURCE_REPO_URI] !== expectRepoUri) {
    return { ok: false, reason: `built from ${ext[OID_SOURCE_REPO_URI] ?? 'an unknown repo'}` }
  }
  if (!ext[OID_BUILD_SIGNER_URI]?.startsWith(expectWorkflowPrefix)) {
    return { ok: false, reason: `built by ${ext[OID_BUILD_SIGNER_URI] ?? 'an unknown workflow'}` }
  }

  // The statement is covered by the verified signature; tie it to our bytes and the cert.
  const statement = JSON.parse(Buffer.from(provenance.bundle.dsseEnvelope.payload, 'base64').toString('utf8'))
  const lockedHex = Buffer.from(pin.integrity.slice('sha512-'.length), 'base64').toString('hex')
  const subject = statement.subject?.find((s) => s.name === purl(pin.name, pin.version))
  if (!subject || subject.digest?.sha512 !== lockedHex) {
    return { ok: false, reason: 'attested bytes differ from the lockfile' }
  }
  const commit = ext[OID_SOURCE_REPO_DIGEST]
  const statedCommit = statement.predicate?.buildDefinition?.resolvedDependencies?.[0]?.digest?.gitCommit
  if (!commit || statedCommit !== commit) {
    return { ok: false, reason: 'provenance commit does not match its certificate' }
  }
  return { ok: true, commit, ref: ext[OID_SOURCE_REPO_REF] ?? null }
}

// ---------------------------------------------------------------------------------------------
// SDK history

/** True when `commit` is `branch` or one of its ancestors. */
async function isAncestor(commit, branch) {
  const cmp = await github(`/repos/${SDK_REPO}/compare/${commit}...${encodeURIComponent(branch)}`, { allow404: true })
  return cmp?.status === 'ahead' || cmp?.status === 'identical'
}

/**
 * Where a pin's commit stands. `on-main`, `waiting` (its branch hasn't merged yet), or `orphaned`
 * (rewritten, or its branch is gone without it reaching main).
 */
export async function sdkHistory(commit, ref) {
  if (await isAncestor(commit, 'main')) return { state: 'on-main' }
  const branch = ref?.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : null
  if (!branch) return { state: 'orphaned', why: `built from ${ref ?? 'an unknown ref'}, which isn't on main` }
  const head = await github(`/repos/${SDK_REPO}/branches/${encodeURIComponent(branch)}`, { allow404: true })
  if (!head) return { state: 'orphaned', why: `branch ${branch} is gone and the commit isn't on main` }
  if (!(await isAncestor(commit, branch))) {
    return { state: 'orphaned', why: `branch ${branch} was rewritten; the pinned commit is no longer on it` }
  }
  return { state: 'waiting', branch }
}

/** The newest build on this version's dist-tag, when it isn't this one. */
async function newerBuild(pin) {
  const prerelease = pin.version.split('-').slice(1).join('-')
  if (!prerelease) return null
  const id = prerelease.split('.').slice(0, -2).join('.')
  const tags = await fetchJson(`https://registry.npmjs.org/-/package/${npmPath(pin.name)}/dist-tags`, { allow404: true })
  const tagged = tags?.[id] ?? tags?.[`branch-${id}`]
  return tagged && tagged !== pin.version ? tagged : null
}

// ---------------------------------------------------------------------------------------------
// Gates

/** `{ verdict: 'ready'|'parked'|'failed', lines: string[] }` for the Seed pins. */
export async function seedGate(pins, env) {
  const lines = []
  let verdict = 'ready'
  const worsen = (v) => {
    const rank = { ready: 0, parked: 1, failed: 2 }
    if (rank[v] > rank[verdict]) verdict = v
  }

  if (pins.length === 0) return { verdict, lines: ['No @seedprotocol packages in the lockfiles.'] }

  for (const pin of pins) {
    const label = `\`${pin.name}@${pin.version}\``
    const prov = await verifyProvenance(pin)
    if (!prov.ok) {
      worsen('failed')
      lines.push(`❌ ${label}: ${prov.reason}`)
      continue
    }
    const history = await sdkHistory(prov.commit, prov.ref)
    const newer = await newerBuild(pin)
    const notes = []
    if (newer) notes.push(`newer build on its tag: \`${newer}\``)

    if (history.state === 'on-main') {
      lines.push(`✅ ${label}: ${prov.commit.slice(0, 7)} is on SDK main${notes.length ? ` (${notes.join('; ')})` : ''}`)
    } else if (env === 'staging') {
      if (history.state === 'orphaned') notes.push(`orphaned: ${history.why}`)
      lines.push(`✅ ${label}: ${prov.commit.slice(0, 7)} on ${prov.ref ?? 'unknown ref'}${notes.length ? ` (⚠️ ${notes.join('; ')})` : ''}`)
    } else if (history.state === 'waiting') {
      worsen('parked')
      lines.push(`⏸️ ${label}: waiting for SDK branch \`${history.branch}\` to merge`)
    } else {
      worsen('failed')
      lines.push(`❌ ${label}: ${history.why}. Re-pin.`)
    }
  }
  return { verdict, lines }
}

/** `{ verdict, lines }` for deploy-requires.json against the API's /health. */
export async function runtimeGate(requires, apiOrigin) {
  if (requires.api.length === 0) return { verdict: 'ready', lines: ['No API capabilities required.'] }
  if (!apiOrigin) {
    return { verdict: 'failed', lines: ['❌ deploy-requires.json needs API capabilities, but no --api-origin was given.'] }
  }
  let health
  try {
    health = await fetchJson(`${apiOrigin.replace(/\/$/, '')}/health`)
  } catch (err) {
    return { verdict: 'parked', lines: [`⏸️ API /health unreachable: ${err.message}`] }
  }
  const live = new Set(Array.isArray(health?.capabilities) ? health.capabilities : [])
  const missing = requires.api.filter((c) => !live.has(c))
  if (missing.length) {
    return { verdict: 'parked', lines: [`⏸️ waiting on api: ${missing.join(', ')}`] }
  }
  return { verdict: 'ready', lines: [`✅ api has ${requires.api.join(', ')}`] }
}

// ---------------------------------------------------------------------------------------------
// CLI

async function main() {
  const { values } = parseArgs({
    options: {
      env: { type: 'string' },
      'api-origin': { type: 'string' },
      root: { type: 'string' },
      lockfile: { type: 'string', multiple: true },
    },
  })
  const env = values.env
  if (env !== 'staging' && env !== 'production') {
    console.error('Usage: index.mjs --env staging|production [--api-origin URL] [--root DIR] [--lockfile PATH]...')
    process.exit(1)
  }

  const root = values.root ?? rootDir
  const pinsByKey = new Map()
  for (const lockfile of values.lockfile ?? ['bun.lock']) {
    const text = readFileSync(join(root, lockfile), 'utf8')
    const read = lockfile.endsWith('bun.lock') ? readSeedPins : readNpmSeedPins
    for (const pin of read(text)) pinsByKey.set(`${pin.name}@${pin.version}`, pin)
  }
  const pins = [...pinsByKey.values()].sort((a, b) => a.name.localeCompare(b.name))
  const requiresPath = join(root, 'deploy-requires.json')
  const requires = existsSync(requiresPath)
    ? readDeployRequires(readFileSync(requiresPath, 'utf8'))
    : { api: [] }

  const seed = await seedGate(pins, env)
  const runtime = await runtimeGate(requires, values['api-origin'])
  const verdict = [seed.verdict, runtime.verdict].includes('failed')
    ? 'failed'
    : [seed.verdict, runtime.verdict].includes('parked')
      ? 'parked'
      : 'ready'

  const heading = { ready: '✅ Ready', parked: '⏸️ Parked', failed: '❌ Failed' }[verdict]
  const report = [
    `### Release gate (${env}): ${heading}`,
    '',
    '**Seed**',
    ...seed.lines.map((l) => `- ${l}`),
    '',
    '**Runtime**',
    ...runtime.lines.map((l) => `- ${l}`),
    '',
  ].join('\n')

  console.log(report)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `verdict=${verdict}\n`)
  process.exit({ ready: 0, parked: 2, failed: 1 }[verdict])
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main()
}
