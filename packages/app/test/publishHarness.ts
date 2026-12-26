/**
 * Runs a real Seed publish under `bun test`: Seed's node client on a temp directory with the app's
 * schema, and Seed's publish machine, graph walk, payload and `multiPublish` encoding, against
 * loopback stand-ins for the chain (JSON-RPC) and the upload API (Arweave bundler routes). Nothing
 * leaves 127.0.0.1.
 *
 * The one thing replaced is the thirdweb wrapper: `startPublish` calls
 * `ensureSmartWalletThenPublish` from `@seedprotocol/publish/thirdweb`, which needs thirdweb's
 * in-app wallets. The stand-in hands the publish to Seed's `ensureWalletThenPublish` with the
 * harness wallet registered, a local key that sends as the ManagedAccount (Seed's
 * `sendsAsManagedAccount` route).
 *
 * The chain prices a `multiPublish` with {@link chainGas}, from the calldata alone, and answers the
 * reads Seed makes with a deployed, routed, EAS-configured ManagedAccount and every schema
 * registered. A mined `multiPublish` emits EAS `Attested` events in the contract's order, which is
 * what Seed records the publish from.
 *
 * After an upload Seed also follows its data items to Arweave, from a 45 s timer that outlives any one
 * test. The upload API's status route and the Arweave gateway answer it here, so it stays on loopback
 * whenever it fires; {@link PublishHarness.followUploads} fires it at once.
 */
import { mock } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  createWalletClient,
  defineChain,
  encodeAbiParameters,
  encodeEventTopics,
  encodeFunctionResult,
  getAddress,
  http,
  keccak256,
  numberToHex,
  parseTransaction,
  toFunctionSelector,
  zeroAddress,
  type Address,
  type Hex,
} from 'viem'
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts'
import type { Item } from '@seedprotocol/sdk'
import type { Account } from 'thirdweb/wallets'
import { byteLength, chainGas, decodeMultiPublish, isZero, MULTI_PUBLISH_SELECTOR } from './chainGas'

export { chainGas } from './chainGas'

const ZERO_BYTES32: Hex = `0x${'0'.repeat(64)}`
const DEFAULT_BLOCK_GAS_LIMIT = 30_000_000n
/** OP Sepolia: Seed resolves the EAS and SchemaRegistry predeploys and the ManagedAccount factory for it. */
const CHAIN_ID = 11155420
const EAS_ADDRESS: Address = '0x4200000000000000000000000000000000000021'
const SCHEMA_REGISTRY_ADDRESS: Address = '0x4200000000000000000000000000000000000020'
const EXECUTOR_MODULE: Address = getAddress('0x5eed00000000000000000000000000000000e0e0')
/** Every address the harness is asked about has this code, which holds the multiPublish selector. */
const DEPLOYED_CODE: Hex = `0x6080604052${MULTI_PUBLISH_SELECTOR.slice(2)}`

const attestedEvent = {
  type: 'event',
  name: 'Attested',
  inputs: [
    { name: 'recipient', type: 'address', indexed: true },
    { name: 'attester', type: 'address', indexed: true },
    { name: 'uid', type: 'bytes32', indexed: false },
    { name: 'schemaUID', type: 'bytes32', indexed: true },
  ],
} as const

export type SentPublish = {
  /** Gas the chain charged for the call ({@link chainGas}). */
  gas: bigint
  /** The gas limit Seed sent it with (its estimate plus 30% headroom). */
  gasLimit: bigint
  /** Seeds the call creates. */
  seeds: number
  /** Property attestations the call makes (new versions are not counted). */
  attestations: number
  calldataBytes: number
  /** The call reverted ({@link PublishHarness.failSend}, or it ran out of gas). */
  reverted: boolean
}

export type PublishHarness = {
  /** Every `multiPublish` mined, in order. Schema registrations and other calls are not counted. */
  sends: SentPublish[]
  /** Data items the upload API accepted, summed over batches. */
  uploads: number
  createDraft(model: string, values: Record<string, unknown>): Promise<Item<any>>
  /** The item looked up again by its local id (Seed's loaded instance when it has one). */
  reload(item: Item<any>): Promise<Item<any>>
  /** The harness key, the ManagedAccount's admin, as a thirdweb account: `startPublish`'s `activeAccount`. */
  account: Account
  /** The publisher: the ManagedAccount the harness wallet sends as. */
  getAddress(): Promise<string>
  /** The `multiPublish` send with this 0-based index (counting every send so far) reverts, once. */
  failSend(index: number): void
  /** Runs Seed's follow-up of uploaded data items now, and waits until it has asked for the status of one. */
  followUploads(): Promise<void>
  /** Stops the client and the server; throws when Seed made a request the harness doesn't handle and the test didn't allow. */
  stop(): Promise<void>
}


// --- the thirdweb wrapper -----------------------------------------------------------------------

const realThirdweb = await import('@seedprotocol/publish/thirdweb')

mock.module('@seedprotocol/publish/thirdweb', () => ({
  ...realThirdweb,
  /** Seed's own publish with the registered harness wallet, which sends as the ManagedAccount. */
  ensureSmartWalletThenPublish: async (
    item: Item<any>,
    _activeAccount: unknown,
    getAddressForPublish: () => Promise<string | null>,
    options?: import('@seedprotocol/publish').CreatePublishOptions,
  ) => {
    if (!(await getAddressForPublish())) return { outcome: 'no_address' }
    const { ensureWalletThenPublish } = await import('@seedprotocol/publish')
    return ensureWalletThenPublish(item, options)
  },
}))

// --- Seed's follow-up of uploads ----------------------------------------------------------------

/** The period of the timer `initPublish` starts to follow uploads to Arweave (Seed's arweaveL1Finalize worker). */
const FOLLOW_UPLOADS_MS = 45_000
const FOLLOW_UPLOADS_WAIT_MS = 30_000
/** That timer's callback. Seed starts it once per process, so a second harness finds it here. */
let followUploadsTick: (() => void) | undefined

/** Keeps the callback of Seed's follow-up timer when `initPublish` starts it. The timer itself runs as usual. */
function captureFollowUploadsTick() {
  if (followUploadsTick) return
  const original = globalThis.setInterval
  globalThis.setInterval = ((fn: () => void, ms?: number, ...args: unknown[]) => {
    if (ms === FOLLOW_UPLOADS_MS) {
      followUploadsTick = fn
      globalThis.setInterval = original
    }
    return (original as (...a: unknown[]) => unknown)(fn, ms, ...args)
  }) as typeof setInterval
}

// --- the loopback chain and upload API ----------------------------------------------------------

type Log = { address: Address; topics: Hex[]; data: Hex }
type Mined = {
  hash: Hex
  from: Address
  to: Address
  blockNumber: bigint
  gasUsed: bigint
  status: 'success' | 'reverted'
  logs: Log[]
}

const hexQ = (n: bigint | number) => numberToHex(BigInt(n))
const blockHash = (n: bigint): Hex => keccak256(numberToHex(n, { size: 32 }))
const randomUid = (): Hex => `0x${createHash('sha256').update(crypto.getRandomValues(new Uint8Array(32))).digest('hex')}`

/** ANS-104 id: base64url(sha256(signature)). Ethereum signatures (type 3) are 65 bytes after the 2-byte type. */
function dataItemId(raw: Uint8Array): string | undefined {
  const sigType = raw[0]! | (raw[1]! << 8)
  if (sigType !== 3) return undefined
  return createHash('sha256').update(raw.subarray(2, 2 + 65)).digest('base64url')
}

/** `PUBLISH_HARNESS_DEBUG=1` logs every request the stand-ins get. */
const trace = process.env.PUBLISH_HARNESS_DEBUG ? (...args: unknown[]) => console.log('[publishHarness]', ...args) : () => {}

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly data?: Hex,
  ) {
    super(message)
  }
}

/**
 * Requests every harness expects to leave unhandled, as `stop()` names them. Each must be one Seed
 * or viem recovers from by design, not one that sends Seed down another branch.
 */
const ALWAYS_ALLOWED_UNHANDLED: readonly string[] = [
  // viem's sendTransaction tries it first and fills the transaction itself on -32601.
  'rpc eth_fillTransaction',
]

export type PublishHarnessOptions = {
  blockGasLimit?: bigint
  /** Seed's `maxPublishGas`, the per-transaction cap its local estimate checks before uploads. Seed's default when absent. */
  maxPublishGas?: bigint
  /**
   * Unhandled requests this test expects, as `stop()` names them (`rpc <method>`,
   * `eth_call <selector> to <address>`, `http <METHOD> <path>`). Any other unhandled request makes
   * `stop()` throw: Seed often reads a revert as "not deployed" or "not permitted" and takes a branch
   * production doesn't. Give each entry a comment saying why it is safe.
   */
  allowUnhandled?: readonly string[]
}

export async function startPublishHarness(opts: PublishHarnessOptions = {}): Promise<PublishHarness> {
  const allowedUnhandled = new Set([...ALWAYS_ALLOWED_UNHANDLED, ...(opts.allowUnhandled ?? [])])
  const blockGasLimit = opts.blockGasLimit ?? DEFAULT_BLOCK_GAS_LIMIT
  const sends: SentPublish[] = []
  const failing = new Set<number>()
  const uploaded = new Set<string>()
  let uploads = 0
  let statusRequests = 0
  const mined = new Map<Hex, Mined>()
  const nonces = new Map<string, number>()
  let blockNumber = 1n
  const blockTimes = new Map<bigint, bigint>([[1n, BigInt(Math.floor(Date.now() / 1000))]])
  /** Requests nobody handles, so a failing run says what Seed asked for. */
  const unhandled: string[] = []

  const privateKey = generatePrivateKey()
  const adminAccount = privateKeyToAccount(privateKey)
  const managedAddress = getAddress(`0x5eed${keccak256(adminAccount.address).slice(6, 42)}`)

  const block = (n: bigint) => ({
    number: hexQ(n),
    hash: blockHash(n),
    parentHash: n > 0n ? blockHash(n - 1n) : ZERO_BYTES32,
    timestamp: hexQ(blockTimes.get(n) ?? BigInt(Math.floor(Date.now() / 1000))),
    gasLimit: hexQ(blockGasLimit),
    gasUsed: '0x0',
    baseFeePerGas: '0x3b9aca00',
    miner: zeroAddress,
    nonce: '0x0000000000000000',
    difficulty: '0x0',
    totalDifficulty: '0x0',
    extraData: '0x',
    logsBloom: `0x${'0'.repeat(512)}`,
    sha3Uncles: ZERO_BYTES32,
    stateRoot: ZERO_BYTES32,
    receiptsRoot: ZERO_BYTES32,
    transactionsRoot: ZERO_BYTES32,
    mixHash: ZERO_BYTES32,
    size: '0x0',
    transactions: [...mined.values()].filter((m) => m.blockNumber === n).map((m) => m.hash),
    uncles: [],
  })

  /** Mines a multiPublish: the seeds and versions of every request, then every property, as the contract orders them. */
  function attestedLogs(to: Address, calldata: Hex): Log[] {
    const logs: Log[] = []
    const emit = (recipient: Address, schema: Hex) =>
      logs.push({
        address: EAS_ADDRESS,
        topics: encodeEventTopics({
          abi: [attestedEvent],
          eventName: 'Attested',
          args: { recipient, attester: to, schemaUID: schema },
        }) as Hex[],
        data: encodeAbiParameters([{ type: 'bytes32' }], [randomUid()]),
      })
    const requests = decodeMultiPublish(calldata)
    for (const r of requests) {
      if (isZero(r.seedUid)) emit(zeroAddress, r.seedSchemaUid)
      if (isZero(r.versionUid)) emit(zeroAddress, r.versionSchemaUid)
    }
    for (const r of requests) {
      for (const list of r.listOfAttestations) for (const entry of list.data) emit(entry.recipient, list.schema)
    }
    return logs
  }

  function mine(raw: Hex): Hex {
    const tx = parseTransaction(raw)
    const hash = keccak256(raw)
    const signer = getAddress(adminAccount.address)
    const to = getAddress(tx.to ?? zeroAddress)
    const data = (tx.data ?? '0x') as Hex
    const gasLimit = tx.gas ?? 0n
    if (gasLimit > blockGasLimit) throw new RpcError(-32000, `exceeds block gas limit (${gasLimit} > ${blockGasLimit})`)
    nonces.set(signer.toLowerCase(), (nonces.get(signer.toLowerCase()) ?? 0) + 1)
    blockNumber++
    blockTimes.set(blockNumber, BigInt(Math.floor(Date.now() / 1000)))

    let status: Mined['status'] = 'success'
    let gasUsed = 50_000n
    let logs: Log[] = []
    if (data.slice(0, 10).toLowerCase() === MULTI_PUBLISH_SELECTOR) {
      const priced = chainGas(data)
      const index = sends.length
      const reverted = failing.delete(index) || priced.gas > gasLimit
      status = reverted ? 'reverted' : 'success'
      gasUsed = reverted ? gasLimit : priced.gas
      logs = reverted ? [] : attestedLogs(to, data)
      sends.push({
        gas: priced.gas,
        gasLimit,
        seeds: priced.seeds,
        attestations: priced.attestations,
        calldataBytes: byteLength(data),
        reverted,
      })
    }
    mined.set(hash, { hash, from: signer, to, blockNumber, gasUsed, status, logs })
    return hash
  }

  function receipt(m: Mined) {
    return {
      transactionHash: m.hash,
      transactionIndex: '0x0',
      blockHash: blockHash(m.blockNumber),
      blockNumber: hexQ(m.blockNumber),
      from: m.from,
      to: m.to,
      cumulativeGasUsed: hexQ(m.gasUsed),
      gasUsed: hexQ(m.gasUsed),
      effectiveGasPrice: '0x3b9aca00',
      contractAddress: null,
      logsBloom: `0x${'0'.repeat(512)}`,
      status: m.status === 'success' ? '0x1' : '0x0',
      type: '0x2',
      logs: m.logs.map((log, i) => ({
        ...log,
        blockHash: blockHash(m.blockNumber),
        blockNumber: hexQ(m.blockNumber),
        transactionHash: m.hash,
        transactionIndex: '0x0',
        logIndex: hexQ(i),
        removed: false,
      })),
    }
  }

  /** Contract reads, by selector. */
  const reads: Record<Hex, (data: Hex, to: Address) => Hex> = {
    // ManagedAccount factory / Router: getImplementationForFunction(bytes4). Every function is routed.
    [toFunctionSelector('getImplementationForFunction(bytes4)')]: () =>
      encodeFunctionResult({
        abi: [{ type: 'function', name: 'f', inputs: [], outputs: [{ type: 'address' }], stateMutability: 'view' }],
        functionName: 'f',
        result: getAddress('0x5eed00000000000000000000000000000000ee01'),
      }),
    // Publisher: getEas()
    [toFunctionSelector('getEas()')]: () => encodeAbiParameters([{ type: 'address' }], [EAS_ADDRESS]),
    // SeedExecutorRouterExtension: getSeedExecutor()
    [toFunctionSelector('getSeedExecutor()')]: () =>
      encodeAbiParameters([{ type: 'address' }, { type: 'address' }], [EXECUTOR_MODULE, EAS_ADDRESS]),
    // ManagedAccount: the harness key is its admin and holds no session key.
    [toFunctionSelector('isActiveSigner(address)')]: () => encodeAbiParameters([{ type: 'bool' }], [false]),
    [toFunctionSelector('isAdmin(address)')]: (data) =>
      encodeAbiParameters([{ type: 'bool' }], [BigInt(`0x${data.slice(10)}`) === BigInt(adminAccount.address)]),
    // AccountPermissions: no session keys.
    [toFunctionSelector('getPermissionsForSigner(address)')]: () =>
      encodeAbiParameters(
        [
          {
            type: 'tuple',
            components: [
              { name: 'signer', type: 'address' },
              { name: 'approvedTargets', type: 'address[]' },
              { name: 'nativeTokenLimitPerTransaction', type: 'uint256' },
              { name: 'startTimestamp', type: 'uint128' },
              { name: 'endTimestamp', type: 'uint128' },
            ],
          },
        ],
        [{ signer: zeroAddress, approvedTargets: [], nativeTokenLimitPerTransaction: 0n, startTimestamp: 0n, endTimestamp: 0n }],
      ),
    // SchemaRegistry: getSchema(bytes32). Every schema is registered, with no resolver, revocable.
    [toFunctionSelector('getSchema(bytes32)')]: (data) =>
      encodeAbiParameters(
        [
          {
            type: 'tuple',
            components: [
              { name: 'uid', type: 'bytes32' },
              { name: 'resolver', type: 'address' },
              { name: 'revocable', type: 'bool' },
              { name: 'schema', type: 'string' },
            ],
          },
        ],
        [{ uid: `0x${data.slice(10, 74)}` as Hex, resolver: zeroAddress, revocable: true, schema: '' }],
      ),
    // multiPublish as a simulation: it succeeds.
    [MULTI_PUBLISH_SELECTOR]: () => encodeAbiParameters([{ type: 'bytes32[]' }], [[]]),
  }

  function call(params: { to?: Address; data?: Hex; input?: Hex }): Hex {
    const data = (params.data ?? params.input ?? '0x') as Hex
    const selector = data.slice(0, 10).toLowerCase() as Hex
    const read = reads[selector]
    if (!read) {
      unhandled.push(`eth_call ${selector} to ${params.to}`)
      throw new RpcError(3, 'execution reverted', '0x')
    }
    return read(data, getAddress(params.to ?? zeroAddress))
  }

  function rpc(method: string, params: any[]): unknown {
    trace(method, method === 'eth_call' || method === 'eth_estimateGas' ? String(params[0]?.data ?? params[0]?.input ?? '').slice(0, 10) : '')
    switch (method) {
      case 'eth_chainId':
        return hexQ(CHAIN_ID)
      case 'net_version':
        return String(CHAIN_ID)
      case 'eth_blockNumber':
        return hexQ(blockNumber)
      case 'eth_getBlockByNumber': {
        const tag = params[0]
        const n = typeof tag === 'string' && tag.startsWith('0x') ? BigInt(tag) : blockNumber
        return n > blockNumber ? null : block(n)
      }
      case 'eth_getBlockByHash': {
        for (let n = 0n; n <= blockNumber; n++) if (blockHash(n) === params[0]) return block(n)
        return null
      }
      case 'eth_getCode':
        return DEPLOYED_CODE
      case 'eth_getBalance':
        return hexQ(10n ** 21n)
      case 'eth_getTransactionCount':
        return hexQ(nonces.get(String(params[0]).toLowerCase()) ?? 0)
      case 'eth_gasPrice':
        return '0x3b9aca00'
      case 'eth_maxPriorityFeePerGas':
        return '0x1'
      case 'eth_feeHistory':
        return { oldestBlock: hexQ(blockNumber), baseFeePerGas: ['0x3b9aca00', '0x3b9aca00'], gasUsedRatio: [0], reward: [['0x1']] }
      case 'eth_estimateGas': {
        const data = (params[0]?.data ?? params[0]?.input ?? '0x') as Hex
        if (data.slice(0, 10).toLowerCase() !== MULTI_PUBLISH_SELECTOR) return hexQ(50_000n)
        const { gas } = chainGas(data)
        // As geth: the estimate searches up to the block gas limit and fails above it. Seed reads
        // this error as a part too large and shortens it.
        if (gas > blockGasLimit) throw new RpcError(-32000, `gas required exceeds allowance (${blockGasLimit})`)
        return hexQ(gas)
      }
      case 'eth_call':
        return call(params[0])
      case 'eth_sendRawTransaction':
        return mine(params[0])
      case 'eth_getTransactionReceipt': {
        const m = mined.get(params[0])
        return m ? receipt(m) : null
      }
      case 'eth_getTransactionByHash': {
        const m = mined.get(params[0])
        if (!m) return null
        return {
          hash: m.hash,
          blockHash: blockHash(m.blockNumber),
          blockNumber: hexQ(m.blockNumber),
          transactionIndex: '0x0',
          from: m.from,
          to: m.to,
          input: '0x',
          value: '0x0',
          gas: hexQ(m.gasUsed),
          gasPrice: '0x3b9aca00',
          maxFeePerGas: '0x3b9aca00',
          maxPriorityFeePerGas: '0x1',
          nonce: '0x0',
          type: '0x2',
          chainId: hexQ(CHAIN_ID),
          v: '0x0',
          r: ZERO_BYTES32,
          s: ZERO_BYTES32,
          yParity: '0x0',
          accessList: [],
        }
      }
      case 'eth_getLogs':
        return []
      default:
        unhandled.push(`rpc ${method}`)
        throw new RpcError(-32601, `method ${method} not supported by the publish harness`)
    }
  }

  async function handleRpc(body: any): Promise<unknown> {
    const one = (req: any) => {
      try {
        return { jsonrpc: '2.0', id: req.id, result: rpc(req.method, req.params ?? []) }
      } catch (err) {
        const e = err instanceof RpcError ? err : new RpcError(-32603, err instanceof Error ? err.message : String(err))
        return { jsonrpc: '2.0', id: req.id, error: { code: e.code, message: e.message, ...(e.data ? { data: e.data } : {}) } }
      }
    }
    return Array.isArray(body) ? body.map(one) : one(body)
  }

  function handleBatch(payload: Uint8Array): Response {
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength)
    const count = view.getUint32(0)
    let offset = 4
    for (let i = 0; i < count; i++) {
      const length = view.getUint32(offset)
      offset += 4
      const id = dataItemId(payload.subarray(offset, offset + length))
      if (id) uploaded.add(id)
      offset += length
    }
    uploads += count
    return Response.json({ total: count, succeeded: count, failed: 0 })
  }

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(req) {
      const url = new URL(req.url)
      if (url.pathname !== '/rpc') trace(req.method, url.pathname)
      if (url.pathname === '/rpc' && req.method === 'POST') return Response.json(await handleRpc(await req.json()))
      if (url.pathname === '/api/upload/arweave/batch' && req.method === 'POST') {
        return handleBatch(new Uint8Array(await req.arrayBuffer()))
      }
      const data = url.pathname.match(/^\/api\/upload\/arweave\/data\/([^/]+)$/)
      if (data) return new Response(null, { status: uploaded.has(data[1]!) ? 200 : 404 })
      const status = url.pathname.match(/^\/api\/upload\/arweave\/status\/([^/]+)$/)
      if (status && uploaded.has(status[1]!)) {
        statusRequests++
        // Stored, not yet anchored: Seed asks again on its next tick.
        return Response.json({ dataItemId: status[1], l1: { checked: true, confirmed: false, meetsMinConfirmations: false } })
      }
      // Seed's health check of an Arweave gateway.
      if (url.pathname === '/info' && req.method === 'GET') return Response.json({ network: 'arweave.N.1' })
      if (url.pathname === '/graphql' && req.method === 'POST') {
        // EAS indexer and Arweave GraphQL: nothing indexed.
        return Response.json({ data: { attestations: [], schemas: [], schemata: [], transactions: { edges: [] } } })
      }
      unhandled.push(`http ${req.method} ${url.pathname}`)
      return new Response('not found', { status: 404 })
    },
  })
  const origin = `http://127.0.0.1:${server.port}`
  const rpcUrl = `${origin}/rpc`

  const chain = defineChain({
    id: CHAIN_ID,
    name: 'OP Sepolia (publish harness)',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  })

  // The follow-up tries the graphql URL's host without its port, then this list, by default public gateways.
  const readGateways = process.env.ARWEAVE_READ_GATEWAYS
  process.env.ARWEAVE_READ_GATEWAYS = `127.0.0.1:${server.port}`

  // Seed's node client on a fresh directory with the app's schema.
  const dir = mkdtempSync(path.join(tmpdir(), 'permapress-publish-harness-'))
  const { client, Item } = await import('@seedprotocol/sdk/node')
  await client.init({
    config: {
      schema: path.resolve(import.meta.dir, '../seedSchema.json'),
      filesDir: path.join(dir, '.seed'),
      arweaveDomain: `127.0.0.1:${server.port}`,
      uploadApiBaseUrl: origin,
      eas: { chainId: CHAIN_ID, indexerUrl: `${origin}/graphql` },
    },
    addresses: [adminAccount.address, managedAddress],
    syncFromEasOnAddressChange: false,
  })

  const { initPublish, fromViemWalletClient, setPublishWallet, PublishManager } = await import('@seedprotocol/publish')
  captureFollowUploadsTick()
  // As main.tsx, without thirdweb's in-app wallet: the harness wallet sends as the ManagedAccount.
  initPublish({
    chain,
    rpcUrl,
    easContractAddress: EAS_ADDRESS,
    schemaRegistryAddress: SCHEMA_REGISTRY_ADDRESS,
    uploadApiBaseUrl: origin,
    arweaveUploadVerificationBaseUrl: origin,
    arweaveGraphqlUrl: `${origin}/graphql`,
    modularAccountModuleContract: EXECUTOR_MODULE,
    useModularExecutor: true,
    autoDeployManagedAccount: true,
    getTokenPrices: async () => ({ ethUsd: 3000, arUsd: 10 }),
    ...(opts.maxPublishGas !== undefined ? { maxPublishGas: opts.maxPublishGas } : {}),
  })

  const walletClient = createWalletClient({ account: adminAccount, chain, transport: http(rpcUrl) })
  const adminWallet = fromViemWalletClient(walletClient, { chain })
  // The admin key signs data items; its transactions go to the ManagedAccount, which attests.
  await setPublishWallet({
    signer: adminWallet.signer,
    txSender: { ...adminWallet.txSender, address: managedAddress },
    kind: 'modular',
    publisherAddress: managedAddress,
    adminAddress: adminAccount.address,
    dataItemSigner: adminWallet.signer,
    ownedAddresses: [adminAccount.address, managedAddress],
  })

  // The browser starts the publish manager on load; Node waits for this.
  await PublishManager.ready()

  const { privateKeyToAccount: thirdwebAccount } = await import('thirdweb/wallets')
  const { createThirdwebClient } = await import('thirdweb')
  const account = thirdwebAccount({ client: createThirdwebClient({ clientId: 'publish-harness' }), privateKey })

  return {
    sends,
    get uploads() {
      return uploads
    },
    async createDraft(model, values) {
      return Item.create({ modelName: model, ...values })
    },
    async reload(item) {
      const found = await Item.find({ modelName: item.modelName, seedLocalId: item.seedLocalId, waitForReady: true })
      if (!found) throw new Error(`publishHarness: no ${item.modelName} ${item.seedLocalId} in the database`)
      return found as Item<any>
    },
    account,
    async getAddress() {
      return managedAddress
    },
    failSend(index) {
      failing.add(index)
    },
    async followUploads() {
      const before = statusRequests
      const deadline = Date.now() + FOLLOW_UPLOADS_WAIT_MS
      if (!followUploadsTick) throw new Error(`publishHarness: Seed started no ${FOLLOW_UPLOADS_MS} ms timer`)
      followUploadsTick()
      while (statusRequests === before) {
        if (Date.now() > deadline) throw new Error('publishHarness: Seed asked for no upload status')
        await new Promise((r) => setTimeout(r, 10))
      }
    },
    async stop() {
      PublishManager.stopAll()
      await setPublishWallet(null)
      await client.stop()
      server.stop(true)
      if (readGateways === undefined) delete process.env.ARWEAVE_READ_GATEWAYS
      else process.env.ARWEAVE_READ_GATEWAYS = readGateways
      rmSync(dir, { recursive: true, force: true })
      const unexpected = [...new Set(unhandled)].filter((r) => !allowedUnhandled.has(r))
      if (unexpected.length > 0) {
        throw new Error(
          `publishHarness: Seed made requests the harness doesn't handle (handle them, or pass allowUnhandled with a reason):\n  ${unexpected.join('\n  ')}`,
        )
      }
    },
  } satisfies PublishHarness
}
