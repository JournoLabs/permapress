/**
 * The network the Reader reads, on loopback unless asked otherwise, for `check-reader-scope.mjs`:
 * EAS GraphQL over a list of seeds, the Arweave gateway their bodies are at, and permapress-api's
 * handle lookup.
 *
 * It answers the queries Seed sends and no others. An operator, field or root it doesn't know is an
 * error, recorded in `errors`, so a Seed bump that sends a new one fails with its name rather than
 * showing as records missing from a page.
 */
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { seedSchemaUid, VERSION_SCHEMA_UID } from '@seedprotocol/eas/lite'

const ZERO = `0x${'0'.repeat(64)}`
const UID = /^0x[0-9a-f]{64}$/

const hash = (...parts) => `0x${createHash('sha256').update(parts.join('\n')).digest('hex')}`

const OPERATORS = {
  equals: (value, wanted) => value === wanted,
  in: (value, wanted) => wanted.includes(value),
  notIn: (value, wanted) => !wanted.includes(value),
  startsWith: (value, wanted) => value.startsWith(wanted),
  gt: (value, wanted) => value > wanted,
  gte: (value, wanted) => value >= wanted,
  lt: (value, wanted) => value < wanted,
}

const FIELDS = [
  'id',
  'schemaId',
  'refUID',
  'attester',
  'recipient',
  'timeCreated',
  'revocationTime',
  'revoked',
]

/** The test a `where` makes. The whole of it is read first, so no unknown part goes unnoticed. */
function predicate(where = {}) {
  const tests = Object.entries(where).map(([key, condition]) => {
    if (key === 'AND' || key === 'OR') {
      const all = [condition].flat().map(predicate)
      return key === 'AND' ? (row) => all.every((test) => test(row)) : (row) => all.some((test) => test(row))
    }
    if (!FIELDS.includes(key)) throw new Error(`The stub has no "${key}" to filter by.`)
    const checks = Object.entries(condition).map(([operator, wanted]) => {
      if (!Object.hasOwn(OPERATORS, operator)) {
        throw new Error(`The stub doesn't know the operator "${operator}" (on "${key}").`)
      }
      return (row) => OPERATORS[operator](row[key], wanted)
    })
    return (row) => checks.every((check) => check(row))
  })
  return (row) => tests.every((test) => test(row))
}

function ordering(query, variables) {
  const given = [variables.orderBy ?? []].flat()[0]
  const written = /orderBy:\s*\[?\s*\{\s*(\w+):\s*(\w+)/.exec(query)
  const [field, direction] = given ? Object.entries(given)[0] : (written?.slice(1) ?? [])
  if (!field) return null
  if (!FIELDS.includes(field) || (direction !== 'asc' && direction !== 'desc')) {
    throw new Error(`The stub can't order by ${field} ${direction}.`)
  }
  const sign = direction === 'asc' ? 1 : -1
  return (a, b) => sign * (a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0)
}

/** A property's EAS type, from its name and value, as Seed attests them. */
function easType(name, value) {
  if (Array.isArray(value)) return 'bytes32[]'
  return name !== 'storage_transaction_id' && UID.test(value) ? 'bytes32' : 'string'
}

/**
 * Each seed as the attestations EAS would hold: itself, a version, and a property for each entry of
 * `data`, named as EAS names it (`author_identity_ids`). `versions` gives a seed more than one,
 * each `{ time, data }`, in place of `time` and `data`.
 */
function attest(seeds) {
  const rows = []
  const schemas = new Map()
  const row = (fields) =>
    rows.push({
      recipient: `0x${'0'.repeat(40)}`,
      revoked: false,
      revocationTime: 0,
      isOffchain: false,
      txid: ZERO,
      decodedDataJson: '[]',
      ...fields,
      time: fields.timeCreated,
    })
  for (const { uid, schema, attester, time, data, versions = [{ time, data }] } of seeds) {
    const schemaId = seedSchemaUid(`bytes32 ${schema}`)
    schemas.set(schemaId, { id: schemaId, schema: `bytes32 ${schema}`, schemaNames: [{ name: schema }] })
    row({ id: uid, schemaId, refUID: ZERO, attester, timeCreated: versions[0].time })
    versions.forEach((version, at) => {
      const versionUid = versionUidOf(uid, at)
      row({ id: versionUid, schemaId: VERSION_SCHEMA_UID, refUID: uid, attester, timeCreated: version.time })
      for (const [name, value] of Object.entries(version.data)) {
        const type = easType(name, value)
        row({
          id: hash(versionUid, name),
          schemaId: hash('property', name, type),
          refUID: versionUid,
          attester,
          timeCreated: version.time,
          decodedDataJson: JSON.stringify([{ name, type, value: { name, type, value } }]),
        })
      }
    })
  }
  return { rows, schemas: [...schemas.values()] }
}

/** The uid of a stubbed seed's version, the first being 0. */
export const versionUidOf = (seedUid, at = 0) => hash(seedUid, String(at))

async function readBody(request) {
  let body = ''
  for await (const chunk of request) body += chunk
  return body
}

/**
 * @param {object} network
 * @param {object[]} network.seeds `{ uid, schema, attester, time, data }`, see `attest`
 * @param {Record<string, string>} [network.bodies] Arweave transaction id to HTML
 * @param {Record<string, { seedUid: string, schema: string }>} [network.handles]
 * @param {string} [network.host] The address to listen on. `0.0.0.0` is for a caller in a
 *   container, which reaches this machine by another name than the one in the URLs.
 */
export async function startStubNetwork({ seeds, bodies = {}, handles = {}, host = '127.0.0.1' }) {
  const { rows, schemas } = attest(seeds)
  const requests = []
  const errors = []
  const stub = {
    requests,
    errors,
    /** Set to `(root, variables) => boolean` to answer an error to the reads it picks. */
    fail: null,
  }

  function answer({ query, variables = {} }) {
    const root = /\{\s*(\w+)\s*:\s*(\w+)\s*\(/.exec(query)
    if (!root || (root[2] !== 'attestations' && root[2] !== 'schemata')) {
      throw new Error(`The stub doesn't answer this query: ${query.trim().slice(0, 200)}`)
    }
    const [, name, kind] = root
    requests.push(`${name} ${JSON.stringify(variables)}`)
    if (stub.fail?.(name, variables)) return { failed: `${name} failed, as the check asked.` }
    if (kind === 'schemata') {
      const wanted = variables.where?.id ?? {}
      const [operator] = Object.keys(wanted)
      if (operator !== 'in' && operator !== 'equals') throw new Error(`The stub finds schemas by id, not ${operator}.`)
      return { data: { [name]: schemas.filter((schema) => OPERATORS[operator](schema.id, wanted[operator])) } }
    }
    let found = rows.filter(predicate(variables.where))
    const order = ordering(query, variables)
    if (order) found = found.sort(order)
    const skip = variables.skip ?? 0
    return { data: { [name]: found.slice(skip, variables.take == null ? undefined : skip + variables.take) } }
  }

  async function handle(request, response) {
    const { pathname } = new URL(request.url, 'http://stub')
    const send = (status, type, body) => {
      response.writeHead(status, { 'content-type': type })
      response.end(body)
    }
    const json = (status, body) => send(status, 'application/json', JSON.stringify(body))
    if (request.method === 'POST' && pathname === '/graphql') {
      try {
        const answered = answer(JSON.parse(await readBody(request)))
        return answered.failed ? json(500, { errors: [{ message: answered.failed }] }) : json(200, answered)
      } catch (error) {
        errors.push(error.message)
        return json(500, { errors: [{ message: error.message }] })
      }
    }
    requests.push(`${request.method} ${pathname}`)
    const tx = /^\/gateway\/(?:raw\/)?([A-Za-z0-9_-]{43})$/.exec(pathname)?.[1]
    if (tx && Object.hasOwn(bodies, tx)) return send(200, 'text/html; charset=utf-8', bodies[tx])
    const name = /^\/api\/handles\/([^/]+)\/resolve$/.exec(pathname)?.[1]
    if (name && Object.hasOwn(handles, name)) return json(200, handles[name])
    send(404, 'text/plain', 'not found')
  }

  const server = createServer((request, response) => void handle(request, response))
  await new Promise((ready) => server.listen(0, host, ready))
  const named = host === '0.0.0.0' ? '127.0.0.1' : host.includes(':') ? `[${host}]` : host
  const origin = `http://${named}:${server.address().port}`
  return Object.assign(stub, {
    easUrl: `${origin}/graphql`,
    gatewayUrl: `${origin}/gateway`,
    close: () =>
      new Promise((closed) => {
        server.close(closed)
        server.closeAllConnections()
      }),
  })
}
