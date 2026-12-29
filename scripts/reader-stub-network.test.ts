// The stub the Reader's scope check reads from: EAS GraphQL with the operators Seed sends, and a
// gateway. An operator it doesn't know is an error, so a Seed bump that sends a new one fails here
// or in the check, not as a page with records quietly missing.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { seedSchemaUid, VERSION_SCHEMA_UID } from '@seedprotocol/eas/lite'
import { startStubNetwork } from './reader-stub-network.mjs'

const OWNER = `0x${'1'.repeat(40)}`
const STRANGER = `0x${'2'.repeat(40)}`
const uid = (digit: string) => `0x${digit.repeat(64)}`
const TX = 'T'.repeat(43)

let stub: Awaited<ReturnType<typeof startStubNetwork>>

beforeAll(async () => {
  stub = await startStubNetwork({
    seeds: [
      { uid: uid('a'), schema: 'post', attester: OWNER, time: 10, data: { title: 'One' } },
      { uid: uid('b'), schema: 'post', attester: STRANGER, time: 20, data: { title: 'Two' } },
      { uid: uid('c'), schema: 'post', attester: OWNER, time: 30, data: { title: 'Three' } },
      {
        uid: uid('d'),
        schema: 'publication',
        attester: OWNER,
        time: 40,
        data: { name: 'Title', admin_identity_ids: [uid('a')] },
      },
    ],
    bodies: { [TX]: '<p>Body</p>' },
    handles: { ada: { seedUid: uid('a'), schema: 'identity' } },
  })
})
afterAll(() => stub.close())

type Row = { id: string; decodedDataJson: string; refUID: string; schemaId: string }

async function gql(query: string, variables: Record<string, unknown>) {
  const response = await fetch(stub.easUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  return { status: response.status, body: (await response.json()) as { data?: any; errors?: { message: string }[] } }
}

const SEEDS = `query GetSeedsLean($where: AttestationWhereInput!, $take: Int, $skip: Int) {
  itemSeeds: attestations(where: $where, orderBy: [{ timeCreated: desc }], take: $take, skip: $skip) { id }
}`

const post = { schemaId: { equals: seedSchemaUid('bytes32 post') } }

async function posts(where: Record<string, unknown>, page: Record<string, number> = {}) {
  const { body } = await gql(SEEDS, { where: { ...post, ...where }, ...page })
  expect(body.errors).toBeUndefined()
  return (body.data.itemSeeds as Row[]).map((row) => row.id)
}

describe('the operators', () => {
  test('equals', async () => {
    expect(await posts({ attester: { equals: STRANGER } })).toEqual([uid('b')])
  })

  test('in and notIn', async () => {
    expect(await posts({ id: { in: [uid('a'), uid('b')] } })).toEqual([uid('b'), uid('a')])
    expect(await posts({ id: { notIn: [uid('a'), uid('b')] } })).toEqual([uid('c')])
  })

  test('startsWith', async () => {
    expect(await posts({ id: { startsWith: '0xcccc' } })).toEqual([uid('c')])
  })

  test('gt, gte and lt', async () => {
    expect(await posts({ timeCreated: { gt: 20 } })).toEqual([uid('c')])
    expect(await posts({ timeCreated: { gte: 20 } })).toEqual([uid('c'), uid('b')])
    expect(await posts({ timeCreated: { lt: 20 } })).toEqual([uid('a')])
  })

  test('AND and OR', async () => {
    expect(await posts({ AND: [{ timeCreated: { gt: 10 } }, { attester: { equals: OWNER } }] })).toEqual([uid('c')])
    expect(await posts({ OR: [{ timeCreated: { lt: 20 } }, { attester: { equals: STRANGER } }] })).toEqual([
      uid('b'),
      uid('a'),
    ])
  })

  test('take and skip page through, newest first', async () => {
    expect(await posts({}, { take: 2 })).toEqual([uid('c'), uid('b')])
    expect(await posts({}, { take: 2, skip: 2 })).toEqual([uid('a')])
  })

  test('orderBy is read from the query', async () => {
    const { body } = await gql(SEEDS.replace('desc', 'asc'), { where: post })
    expect((body.data.itemSeeds as Row[]).map((row) => row.id)).toEqual([uid('a'), uid('b'), uid('c')])
  })
})

describe('what it does not know', () => {
  test.each([
    ['an operator', { id: { contains: 'a' } }, 'contains'],
    // Reported even where an earlier condition already excludes every row.
    ['an operator behind a false condition', { AND: [{ timeCreated: { gt: 99 } }, { id: { lte: 'a' } }] }, 'lte'],
    ['a logical operator', { NOT: [post] }, 'NOT'],
    ['a field', { txid: { equals: 'a' } }, 'txid'],
  ])('%s is an error', async (_what, where, named) => {
    const { status, body } = await gql(SEEDS, { where })
    expect(status).toBe(500)
    expect(body.errors![0]!.message).toContain(named)
    expect(stub.errors.at(-1)).toContain(named)
  })

  test('a root field is an error', async () => {
    const { status } = await gql('query { things: offchainThings { id } }', {})
    expect(status).toBe(500)
  })
})

describe('a seed', () => {
  test('has a version whose properties decode as EAS returns them', async () => {
    const ask = (refUID: string, schemaId: Record<string, unknown>) =>
      gql(SEEDS, { where: { refUID: { in: [refUID] }, schemaId } }).then((r) => r.body.data.itemSeeds as Row[])
    const [version] = await ask(uid('d'), { equals: VERSION_SCHEMA_UID })
    const properties = await ask(version!.id, { notIn: [] })
    const decoded = properties.map((p) => JSON.parse(p.decodedDataJson)[0].value)
    expect(decoded).toContainEqual({ name: 'name', type: 'string', value: 'Title' })
    expect(decoded).toContainEqual({ name: 'admin_identity_ids', type: 'bytes32[]', value: [uid('a')] })
  })

  test('has a schema that can be named', async () => {
    const id = seedSchemaUid('bytes32 post')
    const { body } = await gql(
      'query GetSchemas($where: SchemaWhereInput!) { schemas: schemata(where: $where) { id schema } }',
      { where: { id: { in: [id] } } },
    )
    expect(body.data.schemas).toEqual([{ id, schema: 'bytes32 post', schemaNames: [{ name: 'post' }] }])
  })
})

describe('the address it listens on', () => {
  test('is the host it is given, which its URLs name', async () => {
    const other = await startStubNetwork({ seeds: [], host: '::1' })
    const { port, hostname } = new URL(other.easUrl)
    expect(hostname).toBe('[::1]')
    expect((await fetch(other.gatewayUrl)).status).toBe(404)
    await expect(fetch(`http://127.0.0.1:${port}/`)).rejects.toThrow()
    await other.close()
  })

  test('is every address for 0.0.0.0, and the URLs name loopback', async () => {
    const other = await startStubNetwork({ seeds: [], host: '0.0.0.0' })
    expect(new URL(other.easUrl).hostname).toBe('127.0.0.1')
    expect((await fetch(other.gatewayUrl)).status).toBe(404)
    await other.close()
  })

  test('is loopback when left out', () => {
    expect(new URL(stub.easUrl).hostname).toBe('127.0.0.1')
  })
})

describe('the rest of the network', () => {
  const origin = () => new URL(stub.easUrl).origin

  test('serves a body at the gateway', async () => {
    expect(await (await fetch(`${stub.gatewayUrl}/raw/${TX}`)).text()).toBe('<p>Body</p>')
    expect((await fetch(`${stub.gatewayUrl}/raw/${'U'.repeat(43)}`)).status).toBe(404)
  })

  test('answers a handle', async () => {
    const found = await fetch(`${origin()}/api/handles/ada/resolve`)
    expect(await found.json()).toEqual({ seedUid: uid('a'), schema: 'identity' })
    expect((await fetch(`${origin()}/api/handles/nobody/resolve`)).status).toBe(404)
  })

  test('keeps a log of what it was asked', () => {
    expect(stub.requests.some((r) => r.startsWith('itemSeeds {'))).toBe(true)
    expect(stub.requests).toContain(`GET /gateway/raw/${TX}`)
  })

  test('fails the reads it is told to', async () => {
    stub.fail = (root) => root === 'itemSeeds'
    const { status, body } = await gql(SEEDS, { where: post })
    stub.fail = null
    expect(status).toBe(500)
    expect(body.errors).toHaveLength(1)
  })
})
