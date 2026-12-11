/**
 * live:publish-large — publishes a large Portfolio on the local twin and reports how Seed split it
 * into `multiPublish` parts (Seed 0.8.3, ADR 0036; PermaPress decision 0309).
 *
 *   LIVE_PUBLISH_KEY=0x… LIVE_PUBLISH_UPLOAD_URL=http://127.0.0.1:<port> bun run live:publish-large
 *
 * It builds the Portfolio fixture from packages/app/test/largeGraphs.ts as drafts in a temp Seed
 * database, runs `runPublish` (the same path the app takes), then reads every `multiPublish`
 * transaction the run mined and prints, per part: its seeds, attestations and attested bytes, the
 * gas limit Seed sent it with, the node's `eth_estimateGas` (replayed at the block before), `gasUsed`
 * from the receipt, how much of the per-transaction ceiling it used, and what the test chain
 * (packages/app/test/chainGas.ts) would have charged. It ends with Seed's
 * `expectedPublishTransactions` against the parts sent, and fails when a part reverted, went over
 * the ceiling, or an item of the Portfolio wasn't published.
 *
 * Publishing creates real attestations on whatever chain the RPC is. So it refuses to start unless
 * the twin (OP Sepolia forked under chain id 31337, see "Design: Permapress without a fixed chain") is
 * what it is talking to, and unless uploads go to a local seed-protocol-server (the twin has no
 * gateway: any other endpoint writes paid Arweave data; `--paid-uploads` accepts that).
 *
 * Environment:
 *   LIVE_PUBLISH_KEY         private key of the ManagedAccount's admin. Fund it on the twin first
 *                            (`bun run twin:fund <address>` in seed-protocol). No default; never printed.
 *   LIVE_PUBLISH_UPLOAD_URL  base URL of the upload API (seed-protocol-server). No default.
 *   SEED_TWIN_JSON           path to twin.json, as for the dev server.
 * With `--fail-part N`, part N is sent with half its gas so it reverts, and the script then
 * publishes the same item again: Seed 0.8.3 replaces the parked run. It reports each run's parts
 * and upload batches, and fails unless the second run uploads nothing, sends only what is left, and
 * every seed is created once across both.
 *
 * Flags: --paid-uploads, --sections N (default 4), --clips N (default 4, per section),
 *        --post (publish the large Post of packages/app/test/largeGraphs.ts instead, whose body is an
 *        upload), --authors N (default 26, for --post), --fail-part N,
 *        --unfunded-managed (leave the ManagedAccount without ETH; see where it is funded),
 *        --seed-rpc-default-timeout (keep viem's 10 s timeout for Seed's RPC calls; see where it is raised).
 */
import fs from 'node:fs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWalletClient, getAddress, http, isHex, type Address, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { defaultTwinJsonPath, loopback, readTwinJson, type TwinJson } from '../packages/vite-config/src/twin.ts'

const TWIN_CHAIN_ID = 31337
const RPC_TIMEOUT_MS = 300_000
const repoRoot = path.resolve(fileURLToPath(import.meta.url), '../..')

function refuse(reason: string): never {
  console.error(`live:publish-large: refusing to start: ${reason}`)
  process.exit(1)
}

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.localhost')
}

const args = process.argv.slice(2)
const paidUploads = args.includes('--paid-uploads')
function numberFlag(name: string, fallback: number): number {
  const i = args.indexOf(name)
  if (i < 0) return fallback
  const n = Number(args[i + 1])
  if (!Number.isInteger(n) || n < 1) refuse(`${name} needs a positive integer`)
  return n
}
const sections = numberFlag('--sections', 4)
const clipsPerSection = numberFlag('--clips', 4)
const authors = numberFlag('--authors', 26)
const failPart = args.includes('--fail-part') ? numberFlag('--fail-part', 0) : 0
const graph = args.includes('--post') ? 'post' : 'portfolio'

// --- Safety checks, in the order a missing twin shows up ----------------------------------------

const twinFile = process.env.SEED_TWIN_JSON?.trim() || defaultTwinJsonPath(repoRoot)
if (!fs.existsSync(twinFile)) {
  refuse(`twin.json not found at ${twinFile}. Run \`bun run twin:up\` in seed-protocol, or set SEED_TWIN_JSON.`)
}
let twin: TwinJson
try {
  twin = readTwinJson(twinFile)
} catch (e) {
  refuse(`${e instanceof Error ? e.message : String(e)}`)
}
if (twin.chainId !== TWIN_CHAIN_ID) {
  refuse(`${twinFile} says chain id ${twin.chainId}, not ${TWIN_CHAIN_ID}. This script only publishes on the twin.`)
}
/** A twin.json URL, made loopback-form; refuses when it is malformed or names another machine. */
function twinUrl(field: 'rpcUrl' | 'bundlerUrl' | 'easGraphqlUrl'): string {
  try {
    const url = loopback(twin[field])
    if (isLoopbackHost(new URL(url).hostname)) return url
    refuse(`twin.json ${field} (${url}) is not on this machine.`)
  } catch (e) {
    if (e instanceof TypeError) refuse(`twin.json ${field} is not a valid URL.`)
    throw e
  }
}
const rpcUrl = twinUrl('rpcUrl')
const bundlerUrl = twinUrl('bundlerUrl')
const easGraphqlUrl = twinUrl('easGraphqlUrl')

async function rpc<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    redirect: 'error',
    // The forked Hardhat node fetches state from OP Sepolia on first touch, and a 15M-gas part takes it over 10 s.
    signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
  })
  const body = (await res.json()) as { result?: T; error?: { message?: string } }
  if (body.error) throw new Error(`${method}: ${body.error.message ?? 'RPC error'}`)
  return body.result as T
}

try {
  const reported = Number(await rpc<string>('eth_chainId'))
  if (reported !== TWIN_CHAIN_ID) {
    refuse(`${rpcUrl} answers eth_chainId ${reported}, not ${TWIN_CHAIN_ID}. twin.json may be stale.`)
  }
} catch (e) {
  refuse(`the twin RPC ${rpcUrl} doesn't answer (${e instanceof Error ? e.message : String(e)}). Run \`bun run twin:up\` in seed-protocol.`)
}

const key = process.env.LIVE_PUBLISH_KEY?.trim()
if (!key) refuse('LIVE_PUBLISH_KEY is not set (private key of the ManagedAccount admin, funded on the twin).')
if (!isHex(key) || key.length !== 66) refuse('LIVE_PUBLISH_KEY is not a 0x-prefixed 32-byte hex key.')

const uploadUrl = process.env.LIVE_PUBLISH_UPLOAD_URL?.trim()
if (!uploadUrl) {
  refuse('LIVE_PUBLISH_UPLOAD_URL is not set. Point it at a local seed-protocol-server (or a paid gateway, with --paid-uploads).')
}
let uploadOrigin: URL
try {
  uploadOrigin = new URL(uploadUrl)
} catch {
  refuse('LIVE_PUBLISH_UPLOAD_URL is not a URL.')
}
if (!isLoopbackHost(uploadOrigin.hostname) && !paidUploads) {
  refuse(
    `uploads would go to ${uploadOrigin.origin}, not this machine, and write paid Arweave data. Run seed-protocol-server locally, or pass --paid-uploads.`,
  )
}
const uploadBase = uploadOrigin.origin

// --- Bootstrap: Seed's node client and publish machine against the twin -------------------------

const { mock } = await import('bun:test')
// Seed's public client uses viem's `http` with its 10 s default. On the fork, an estimate for a part
// that writes new attestation slots takes 30 s or more (Hardhat fetches each untouched slot from OP
// Sepolia), so Seed's estimate times out, it treats the part as fitting and sends it on its byte
// heuristic, and the part reverts. A longer default lets Seed see the node's estimate, as it does
// on a real node. `--seed-rpc-default-timeout` keeps viem's 10 s to reproduce that.
if (!args.includes('--seed-rpc-default-timeout')) {
  const viem = await import('viem')
  const realHttp = viem.http
  mock.module('viem', () => ({
    ...viem,
    http: (url?: string, config?: Parameters<typeof realHttp>[1]) => realHttp(url, { timeout: RPC_TIMEOUT_MS, ...config }),
  }))
}
const realThirdweb = await import('@seedprotocol/publish/thirdweb')
// As publishHarness.ts: thirdweb's in-app wallet is replaced by the local key sending as the ManagedAccount.
mock.module('@seedprotocol/publish/thirdweb', () => ({
  ...realThirdweb,
  ensureSmartWalletThenPublish: async (
    item: unknown,
    _activeAccount: unknown,
    getAddressForPublish: () => Promise<string | null>,
    options?: import('@seedprotocol/publish').CreatePublishOptions,
  ) => {
    if (!(await getAddressForPublish())) return { outcome: 'no_address' }
    const { ensureWalletThenPublish } = await import('@seedprotocol/publish')
    return ensureWalletThenPublish(item as never, options)
  },
}))

const account = privateKeyToAccount(key as Hex)
const adminAddress = getAddress(account.address)
const chain = {
  id: TWIN_CHAIN_ID,
  name: 'PermaPress twin',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
  testnet: true,
}

const balance = BigInt(await rpc<string>('eth_getBalance', [adminAddress, 'latest']))
if (balance === 0n) {
  refuse(`${adminAddress} holds no ETH on the twin. Run \`bun run twin:fund ${adminAddress}\` in seed-protocol.`)
}

const dir = mkdtempSync(path.join(tmpdir(), 'permapress-live-publish-'))
const { client, Item } = await import('@seedprotocol/sdk/node')
await client.init({
  config: {
    schema: path.join(repoRoot, 'packages/app/seedSchema.json'),
    filesDir: path.join(dir, '.seed'),
    arweaveDomain: uploadOrigin.host,
    uploadApiBaseUrl: uploadBase,
    eas: { chainId: TWIN_CHAIN_ID, indexerUrl: easGraphqlUrl },
  },
  addresses: [adminAddress],
  syncFromEasOnAddressChange: false,
})

const publish = await import('@seedprotocol/publish')
publish.initPublish({
  chain,
  rpcUrl,
  easContractAddress: twin.contracts.eas,
  schemaRegistryAddress: twin.contracts.schemaRegistry,
  managedAccountFactoryAddress: twin.contracts.managedAccountFactory,
  uploadApiBaseUrl: uploadBase,
  arweaveUploadVerificationBaseUrl: uploadBase,
  arweaveGraphqlUrl: `${uploadBase}/graphql`,
  modularAccountModuleContract: twin.contracts.seedProtocolExecutor,
  useModularExecutor: true,
  autoDeployManagedAccount: true,
  thirdweb: { bundlerUrl: bundlerUrl, sponsorGas: false, modularWalletMode: 'EOA' },
  maxAutomationExposureWei: 100n * 10n ** 18n,
  getTokenPrices: async () => ({ ethUsd: 3000, arUsd: 10 }),
})

const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl, { timeout: RPC_TIMEOUT_MS }) })
const adminWallet = publish.fromViemWalletClient(walletClient as never, { chain: chain as never })

const thirdweb = await import('@seedprotocol/publish/thirdweb')
const managedAddress = getAddress(await thirdweb.getSmartWalletAddressForAdmin(adminAddress))
if (!(await thirdweb.isSmartWalletDeployed(managedAddress))) {
  console.log(`Deploying the ManagedAccount ${managedAddress} for ${adminAddress} through the twin's factory…`)
  await thirdweb.deployManagedAccountViaFactory({ adminAddress, signingAccount: adminWallet as never })
}
// Seed estimates each part from the ManagedAccount. Hardhat checks that sender's balance in
// eth_estimateGas ("Sender doesn't have enough funds"), which Seed doesn't read as insufficient
// funds, and it rejects the state override Seed retries with. With no estimate Seed falls back to
// its byte heuristic, which undercounts, and the part reverts. So the ManagedAccount gets ETH too,
// as the app's twin funding panel gives it. `--unfunded-managed` skips this to reproduce that.
if (!args.includes('--unfunded-managed') && BigInt(await rpc<string>('eth_getBalance', [managedAddress, 'latest'])) === 0n) {
  console.log(`Funding the ManagedAccount ${managedAddress} on the twin (hardhat_setBalance, 1000 ETH)…`)
  await rpc('hardhat_setBalance', [managedAddress, `0x${(1000n * 10n ** 18n).toString(16)}`])
}
// `--fail-part N`: part N is sent with half the gas limit Seed chose, so it runs out of gas on chain
// partway through the run, as a part Seed under-sized would.
const MULTI_PUBLISH_HEX = 'a1263421'
let multiPublishSends = 0
let failPartAt = failPart
type SendTx = Parameters<typeof adminWallet.txSender.sendTransaction>[0]
const sendTransaction = (tx: SendTx) => {
  if (String((tx as { data?: string }).data ?? '').toLowerCase().includes(MULTI_PUBLISH_HEX)) {
    multiPublishSends++
    const gas = (tx as { gas?: bigint }).gas
    if (failPartAt && multiPublishSends === failPartAt && gas) {
      console.log(`--fail-part ${failPartAt}: sending part ${multiPublishSends} with ${gas / 2n} gas instead of ${gas}.`)
      return adminWallet.txSender.sendTransaction({ ...tx, gas: gas / 2n } as SendTx)
    }
  }
  return adminWallet.txSender.sendTransaction(tx)
}
await publish.setPublishWallet({
  signer: adminWallet.signer,
  txSender: { ...adminWallet.txSender, sendTransaction, address: managedAddress },
  kind: 'modular',
  publisherAddress: managedAddress,
  adminAddress,
  dataItemSigner: adminWallet.signer,
  ownedAddresses: [adminAddress, managedAddress],
} as never)
await publish.PublishManager.ready()

// --- Publish ------------------------------------------------------------------------------------

const { runPublish } = await import('../packages/app/src/helpers/runPublish.ts')
const { buildLargePortfolio, buildLargePost } = await import('../packages/app/test/largeGraphs.ts')
const { byteLength, chainGas, decodeMultiPublish, isZero, MULTI_PUBLISH_SELECTOR } = await import('../packages/app/test/chainGas.ts')

/** Seed's default `maxPublishGas` (PUBLISH_MAX_GAS); this script doesn't set one. */
const MAX_PUBLISH_GAS = 16_000_000n

type Counts = { seeds: number; versions: number; attestations: number; bytes: number }

function countsOf(calldata: Hex): Counts {
  const c: Counts = { seeds: 0, versions: 0, attestations: 0, bytes: 0 }
  for (const r of decodeMultiPublish(calldata)) {
    if (isZero(r.seedUid)) c.seeds++
    if (isZero(r.versionUid)) c.versions++
    for (const list of r.listOfAttestations) {
      for (const entry of list.data) {
        c.attestations++
        c.bytes += byteLength(entry.data)
      }
    }
  }
  return c
}

type Part = {
  reverted: boolean
  gasLimit: bigint
  estimate: bigint | null
  used: bigint
  standIn: bigint
  counts: Counts
}

const pct = (n: bigint, of: bigint) => `${((Number(n) / Number(of)) * 100).toFixed(1)}%`

/** Upload batches Seed posted, counted at the fetch it makes. */
let uploadBatches = 0
const realFetch = globalThis.fetch
globalThis.fetch = Object.assign(
  (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url.startsWith(`${uploadBase}/api/upload/arweave/batch`)) uploadBatches++
    return realFetch(input, init)
  },
  realFetch,
)

type Run = { error: string | null; expected: number | undefined; parts: Part[]; uploads: number }

async function publishOnce(item: { seedLocalId: string }, ceiling: bigint): Promise<Run> {
  const uploadsBefore = uploadBatches
  const startBlock = BigInt(await rpc<string>('eth_blockNumber'))
  const result = await runPublish({
    item: item as never,
    publishMode: 'patch',
    activeAccount: undefined,
    getAddressForPublish: async () => managedAddress,
  })
  if (result.outcome !== 'started') {
    throw new Error(`publish did not start: ${result.outcome}${'detail' in result && result.detail ? ` (${result.detail})` : ''}`)
  }
  let error: string | null = null
  try {
    await publish.waitForPublishActor(result.publish, item.seedLocalId)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
  }
  const context = (result.publish.getSnapshot() as { context?: { expectedPublishTransactions?: number } }).context
  const endBlock = BigInt(await rpc<string>('eth_blockNumber'))

  // Every multiPublish the run mined. The call may be wrapped (the ManagedAccount's execute, a bundler's
  // handleOps), so the calldata is found by its selector inside the transaction's input.
  const selector = MULTI_PUBLISH_SELECTOR.slice(2).toLowerCase()
  const parts: Part[] = []
  for (let b = startBlock + 1n; b <= endBlock; b++) {
    const block = await rpc<{ transactions: { hash: Hex; from: Address; to: Address | null; input: Hex; value: Hex; gas: Hex }[] }>(
      'eth_getBlockByNumber',
      [`0x${b.toString(16)}`, true],
    )
    for (const tx of block.transactions) {
      const at = tx.input.toLowerCase().indexOf(selector)
      if (at < 2) continue
      const calldata = `0x${tx.input.slice(at)}` as Hex
      let counts: Counts
      try {
        counts = countsOf(calldata)
      } catch {
        continue
      }
      const receipt = await rpc<{ gasUsed: Hex; status: Hex }>('eth_getTransactionReceipt', [tx.hash])
      let estimate: bigint | null = null
      try {
        estimate = BigInt(
          await rpc<string>('eth_estimateGas', [
            { from: tx.from, to: tx.to, data: tx.input, value: tx.value },
            `0x${(b - 1n).toString(16)}`,
          ]),
        )
      } catch {
        // Printed as n/a.
      }
      parts.push({
        reverted: receipt.status !== '0x1',
        gasLimit: BigInt(tx.gas),
        estimate,
        used: BigInt(receipt.gasUsed),
        standIn: chainGas(calldata).gas,
        counts,
      })
    }
  }

  console.log('\npart  seeds attest bytes    gasLimit  eth_estimateGas     gasUsed  of ceiling   test chain')
  for (const [i, p] of parts.entries()) {
    console.log(
      `${String(i + 1).padStart(4)}${p.reverted ? '!' : ' '} ${String(p.counts.seeds).padStart(5)} ${String(p.counts.attestations).padStart(6)} ${String(p.counts.bytes).padStart(5)} ${String(p.gasLimit).padStart(11)} ${String(p.estimate ?? 'n/a').padStart(16)} ${String(p.used).padStart(11)} ${pct(p.used, ceiling).padStart(11)} ${String(p.standIn).padStart(12)}`,
    )
  }
  const run: Run = { error, expected: context?.expectedPublishTransactions, parts, uploads: uploadBatches - uploadsBefore }
  console.log(
    `${parts.length} parts, ${seedsCreated(run)} seeds created, ${run.uploads} upload batches; Seed expected ${run.expected ?? 'n/a'} parts (a lower bound).${error ? `\nThe run failed: ${error.split('\n')[0]}` : ''}`,
  )
  return run
}

const seedsCreated = (run: Run) => run.parts.filter((p) => !p.reverted).reduce((n, p) => n + p.counts.seeds, 0)

async function main(): Promise<boolean> {
  const draftFactory = { createDraft: async (model: string, values: Record<string, unknown>) => Item.create({ modelName: model, ...values } as never) }
  let item: { seedLocalId: string; modelName: string }
  let seedsInGraph: number
  if (graph === 'post') {
    console.log(`Building a Post with ${authors} draft authors and a draft Publication…`)
    item = await buildLargePost(draftFactory as never, { authors })
    // The Post, its authors, its Publication, and the storage seed for its body.
    seedsInGraph = 1 + authors + 1 + 1
  } else {
    console.log(`Building a Portfolio of ${sections} sections x ${clipsPerSection} clips…`)
    item = await buildLargePortfolio(draftFactory as never, { sections, clipsPerSection })
    seedsInGraph = 1 + sections + 2 * sections * clipsPerSection
  }

  // Seed's ceiling for one part: the lower of maxPublishGas and the block gas limit (publishGasCeiling).
  const blockGasLimit = BigInt((await rpc<{ gasLimit: string }>('eth_getBlockByNumber', ['latest', false])).gasLimit)
  const ceiling = blockGasLimit < MAX_PUBLISH_GAS ? blockGasLimit : MAX_PUBLISH_GAS
  console.log(`Ceiling per transaction: ${ceiling} gas (block gas limit ${blockGasLimit}, maxPublishGas ${MAX_PUBLISH_GAS}).`)

  const problems: string[] = []
  const runs: Run[] = [await publishOnce(item, ceiling)]
  if (failPart) {
    const [first] = runs
    if (!first!.error) problems.push(`the first run did not fail at part ${failPart}`)
    if (first!.parts.length !== failPart || !first!.parts.at(-1)?.reverted) {
      problems.push(`the first run should end with part ${failPart} reverted; it sent ${first!.parts.length}`)
    }
    failPartAt = 0
    console.log('\nPublishing again, which replaces the parked run…')
    const second = await publishOnce(item, ceiling)
    runs.push(second)
    if (second.uploads > 0) problems.push(`the second run uploaded ${second.uploads} batches again`)
  }
  const last = runs.at(-1)!
  const parts = runs.flatMap((r) => r.parts)
  const failedOnPurpose = failPart ? runs[0]!.parts.at(-1) : undefined

  // A reverted part ran out of gas, so its gasUsed is not what it needed; the node's estimate is.
  const needed = (p: Part) => (p.reverted && p.estimate !== null ? p.estimate : p.used)
  const judged = parts.filter((p) => p !== failedOnPurpose || p.estimate !== null)
  const lowest = Math.min(...judged.map((p) => Number(p.standIn) / Number(needed(p))))
  console.log(
    judged.every((p) => p.standIn >= needed(p))
      ? `\nThe test chain charged at least what every part needed (lowest ratio ${lowest.toFixed(3)}): CI is pessimistic for this fixture.`
      : `\nThe test chain charged less than some part needed (lowest ratio ${lowest.toFixed(3)}): raise CHAIN_GAS in packages/app/test/chainGas.ts.`,
  )
  const headroom = parts.filter((p) => !p.reverted).map((p) => Number(p.gasLimit) / Number(p.used))
  if (headroom.length) console.log(`gasLimit / gasUsed across parts that landed: ${Math.min(...headroom).toFixed(3)} to ${Math.max(...headroom).toFixed(3)}.`)

  if (last.error) problems.push(`the run failed: ${last.error}`)
  if (parts.some((p) => p.reverted && p !== failedOnPurpose)) problems.push('a part reverted (marked !)')
  if (parts.some((p) => p.gasLimit > ceiling)) problems.push('a part was sent with a gas limit over the ceiling')
  if (parts.length < 2) problems.push('the item went out in one transaction; use a larger fixture (--sections, --clips, --authors)')
  if (!failPart && last.expected !== undefined && last.expected > parts.length) {
    problems.push(`Seed expected ${last.expected} parts and sent ${parts.length}`)
  }
  if (!last.error) {
    const reloaded = await Item.find({ modelName: item.modelName, seedLocalId: item.seedLocalId, waitForReady: true })
    if (!reloaded?.seedUid) problems.push(`the ${item.modelName} has no seed uid after the run`)
  }
  const created = runs.reduce((n, r) => n + seedsCreated(r), 0)
  if (created !== seedsInGraph) problems.push(`${created} seeds were created for ${seedsInGraph} items`)
  for (const problem of problems) console.error(`FAIL: ${problem}`)
  return problems.length === 0
}

let failed = false
try {
  failed = !(await main())
} catch (e) {
  failed = true
  console.error(`live:publish-large: ${e instanceof Error ? e.message : String(e)}`)
} finally {
  publish.PublishManager.stopAll()
  await publish.setPublishWallet(null)
  await client.stop()
  rmSync(dir, { recursive: true, force: true })
}
process.exit(failed ? 1 : 0)
