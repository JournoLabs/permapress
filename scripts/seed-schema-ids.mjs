#!/usr/bin/env node
/**
 * Pin the ids in a Seed schema file, or check that every one is pinned.
 *
 *   node scripts/seed-schema-ids.mjs [file ...]          write missing ids; record a new version
 *   node scripts/seed-schema-ids.mjs --check [file ...]  fail if any id is missing or repeated, or if
 *                                                        the content changed without a version bump
 *
 * Defaults to packages/app/seedSchema.json.
 *
 * A complete schema file (`$schema` + `metadata`) with no ids gets them from @seedprotocol/sdk at
 * load time: sha3-256 of the whole normalized schema plus the model (or model + property) name,
 * first 10 hex. Any edit to the file therefore re-derives every id, including models nobody
 * touched. Pinning writes those same derived ids into the file, so devices that already loaded it
 * keep theirs and later edits leave them alone. Ids already in the file are never changed.
 *
 * The derivation mirrors `getSchemaContentForComparison`, `getDeterministicIdsWithPrefix` and
 * `getDeterministicSchemaFileId` in @seedprotocol/sdk 0.7.2 (dist/ClientManager-*.js). See
 * "Change request: don't re-derive every schema id when one property is added".
 *
 * **A content change needs a new `version`.** With the schema id pinned, the SDK saves the schema
 * as `<id>_<name>_v<version>.json`. When the content differs from what a device holds but that file
 * already exists, the SDK loads the old file and the new models and properties never load there
 * (seed-schema-version-reuse.md). So each version's content hash is recorded in
 * `scripts/seed-schema-versions.json`; `--check` fails when the file's content no longer matches
 * the hash recorded for its version, and running without `--check` records a new version's hash.
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const check = args.includes('--check')
const files = args.filter((a) => a !== '--check')
if (!files.length) files.push('packages/app/seedSchema.json')

const sha3 = (s) => createHash('sha3-256').update(s, 'utf8').digest('hex')

/** The SDK keys array-format models and properties by name (normalizeSchemaModels). */
function keyed(list) {
  if (!Array.isArray(list)) return list || {}
  return Object.fromEntries(list.map((x, i) => [x?.name ?? x?.id ?? String(i), x]))
}

/** Same string the SDK hashes: ids and timestamps are not part of it. */
function contentForComparison(schema) {
  const models = keyed(schema.models)
  const normalized = { name: schema.metadata?.name, version: schema.version, models: {}, enums: schema.enums || {} }
  for (const modelName of Object.keys(models).sort()) {
    const model = models[modelName]
    const properties = keyed(model.properties)
    const props = {}
    for (const propName of Object.keys(properties).sort()) {
      const prop = properties[propName]
      const items = prop.items
      props[propName] = {
        type: prop.type ?? prop.dataType,
        ref: prop.ref ?? prop.refModelName,
        refValueType: prop.refValueType ?? items?.type,
        model: prop.model ?? items?.model,
        storage: prop.storage,
      }
    }
    normalized.models[modelName] = { description: model.description, properties: props }
  }
  return JSON.stringify(normalized)
}

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VERSIONS_FILE = resolve(REPO, 'scripts/seed-schema-versions.json')
const versions = JSON.parse(readFileSync(VERSIONS_FILE, 'utf8'))
let versionsChanged = false

/** Compares the file's content with the hash recorded for its version, and records a new version. */
function checkVersion(file, schema, content) {
  // Keyed by path from this repo, so the check gives the same answer from any directory.
  const key = relative(REPO, resolve(file))
  const recorded = (versions[key] ??= {})
  const version = String(schema.version)
  const hash = sha3(content).slice(0, 16)
  const latest = Math.max(0, ...Object.keys(recorded).map(Number))
  if (recorded[version] === hash) return true
  if (recorded[version]) {
    console.error(
      `${file}: the content changed but "version" is still ${version}. Bump it to ${latest + 1}: devices that ` +
        `loaded v${version} keep its models otherwise ("Change request: a changed schema with a pinned id loads the device's old schema file"). Then run ` +
        `node scripts/seed-schema-ids.mjs ${file}`,
    )
    return false
  }
  if (Number(version) < latest) {
    console.error(`${file}: "version" ${version} is below v${latest}, which is already recorded`)
    return false
  }
  if (check) {
    console.error(`${file}: version ${version} isn't recorded. Run: node scripts/seed-schema-ids.mjs ${file}`)
    return false
  }
  recorded[version] = hash
  versionsChanged = true
  console.log(`${file}: recorded version ${version}`)
  return true
}

let failed = false
for (const file of files) {
  const path = resolve(file)
  const raw = readFileSync(path, 'utf8')
  const schema = JSON.parse(raw)
  if (!schema.$schema || !schema.metadata) {
    console.error(`${file}: not a complete schema file ($schema and metadata); the SDK ignores ids in the minimal format`)
    failed = true
    continue
  }
  const content = contentForComparison(schema)
  const derive = (suffix) => sha3(content + suffix).slice(0, 10)
  const missing = []
  const seen = new Map()
  const note = (id, where) => {
    if (seen.has(id)) {
      console.error(`${file}: id ${id} is used by both ${seen.get(id)} and ${where}`)
      failed = true
    }
    seen.set(id, where)
  }

  if (!schema.id) {
    missing.push('schema')
    if (!check) schema.id = sha3(content).slice(0, 10)
  }
  for (const [mi, model] of (Array.isArray(schema.models) ? schema.models : Object.values(schema.models)).entries()) {
    const modelName = Array.isArray(schema.models) ? model.name ?? String(mi) : Object.keys(schema.models)[mi]
    if (!model.id) {
      missing.push(modelName)
      if (!check) model.id = derive(modelName)
    }
    if (model.id) note(model.id, modelName)
    const props = Array.isArray(model.properties) ? model.properties : Object.values(model.properties || {})
    const propNames = Array.isArray(model.properties) ? props.map((p, j) => p.name ?? String(j)) : Object.keys(model.properties || {})
    props.forEach((prop, j) => {
      const where = `${modelName}.${propNames[j]}`
      if (!prop.id) {
        missing.push(where)
        if (!check) prop.id = derive(modelName + propNames[j])
      }
      if (prop.id) note(prop.id, where)
    })
  }

  // Ids come from the content as it is; the version check reads the file as written.
  if (!missing.length && !checkVersion(file, schema, content)) failed = true

  if (check) {
    if (missing.length) {
      console.error(`${file}: ${missing.length} id(s) missing: ${missing.join(', ')}. Run: node scripts/seed-schema-ids.mjs ${file}`)
      failed = true
    } else if (!failed) {
      console.log(`${file}: every schema, model and property id is pinned (${seen.size + 1})`)
    }
    continue
  }

  if (!missing.length) {
    console.log(`${file}: nothing to pin`)
    continue
  }
  writeFileSync(path, JSON.stringify(withIdsFirst(schema), null, 2) + '\n')
  console.log(`${file}: pinned ${missing.length} id(s)`)
  console.log(`  schema ${schema.id}`)
  for (const model of Array.isArray(schema.models) ? schema.models : Object.values(schema.models)) {
    console.log(`  ${model.name} ${model.id}`)
  }
}
if (versionsChanged && !failed) writeFileSync(VERSIONS_FILE, JSON.stringify(versions, null, 2) + '\n')
process.exit(failed ? 1 : 0)

/** Put `id` first in each object it was added to, so the diff reads as ids added and nothing else. */
function withIdsFirst(schema) {
  const first = (o) => (o && typeof o === 'object' && 'id' in o ? { id: o.id, ...o } : o)
  const out = first(schema)
  if (Array.isArray(out.models)) {
    out.models = out.models.map((m) => {
      const mm = first(m)
      if (Array.isArray(mm.properties)) mm.properties = mm.properties.map(first)
      return mm
    })
  }
  return out
}
