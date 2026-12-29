/**
 * live:stand-in-claims — on the local twin, publishes a stand-in from a managed account the way the
 * app does and runs Seed's claim helpers and reads on it (decisions 0246, 0251, 0293).
 *
 *   bun run live:stand-in-claims                 steps 1-5, about a minute
 *   bun run live:stand-in-claims --session-key   step 6: a stand-in an Auto-publish session key made
 *   bun run live:stand-in-claims --asks          step 7: several Asks, and a link used twice. It leaves a
 *                                                claimed stand-in with a post, for the Reader
 *
 * They can run at the same time, but share the twin's one node, so each takes longer than alone.
 *
 * The keys are generated for the run and funded with `hardhat_setBalance`. It adds records to the
 * twin and never resets it, so it can share one with other work. It refuses to start unless twin.json
 * and the RPC both say chain 31337 on this machine. Uploads go to a stub in this process, and
 * scripts/test-network-guard.mjs blocks every other host.
 *
 * What it replaces: the app's managed wallet is thirdweb's in-app wallet in EIP4337 mode, which needs
 * a thirdweb login. Here it is thirdweb's `smartWallet` with a local admin key, the same factory and
 * bundler, and Seed's nonce hook. The session-key wallet is built as permapress-api's feed-publish
 * builds its own; the service itself isn't run.
 *
 * Environment: SEED_TWIN_JSON, path to twin.json, as for the dev server.
 */
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { createPublicClient, defineChain, getAddress, http, parseAbi, parseEventLogs, type Address, type Hex } from 'viem'
import { generatePrivateKey } from 'viem/accounts'
import { defaultTwinJsonPath, loopback, readTwinJson } from '../packages/vite-config/src/twin.ts'

const TWIN_CHAIN_ID = 31337
const RPC_TIMEOUT_MS = 300_000
const INDEX_TIMEOUT_MS = 60_000
const repoRoot = path.resolve(fileURLToPath(import.meta.url), '../..')

function refuse(reason: string): never {
  console.error(`live:stand-in-claims: refusing to start: ${reason}`)
  process.exit(1)
}

const twinFile = process.env.SEED_TWIN_JSON?.trim() || defaultTwinJsonPath(repoRoot)
const twin = readTwinJson(twinFile)
if (twin.chainId !== TWIN_CHAIN_ID) refuse(`${twinFile} says chain ${twin.chainId}, not ${TWIN_CHAIN_ID}.`)
function local(url: string): string {
  const l = loopback(url)
  if (new URL(l).hostname !== '127.0.0.1') refuse(`${url} is not on this machine.`)
  return l
}
const rpcUrl = local(twin.rpcUrl)
const bundlerUrl = local(twin.bundlerUrl)
const easGraphqlUrl = local(twin.easGraphqlUrl)
const eas = getAddress(twin.contracts.eas)
const factoryAddress = twin.contracts.managedAccountFactory

const chain = defineChain({
  id: TWIN_CHAIN_ID,
  name: 'PermaPress twin',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
  testnet: true,
  // The twin mines on every send. viem polls for receipts at half this, instead of every 4 s.
  blockTime: 1_000,
})
const reader = createPublicClient({ chain, transport: http(rpcUrl, { timeout: RPC_TIMEOUT_MS }) })
const reported = await reader.getChainId().catch(() => 0)
if (reported !== TWIN_CHAIN_ID) refuse(`${rpcUrl} answers chain ${reported}. Run \`bun run twin:up\` in seed-protocol.`)

// --- A stub upload API: accepts every data item ---------------------------------------------------

const uploaded = new Set<string>()
const uploads = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  async fetch(req) {
    const { pathname } = new URL(req.url)
    if (pathname === '/api/upload/arweave/batch') {
      const body = Buffer.from(await req.arrayBuffer())
      const count = body.readUInt32BE(0)
      for (let i = 0, at = 4; i < count; i++) {
        const length = body.readUInt32BE(at)
        at += 4
        uploaded.add(createHash('sha256').update(body.subarray(at + 2, at + 67)).digest('base64url'))
        at += length
      }
      return Response.json({ total: count, succeeded: count, failed: 0 })
    }
    const data = pathname.match(/^\/api\/upload\/arweave\/data\/([^/]+)$/)
    if (data) return new Response(null, { status: uploaded.has(data[1]!) ? 200 : 404 })
    if (pathname === '/info') return Response.json({ network: 'arweave.N.1' })
    if (pathname === '/graphql') return Response.json({ data: { transactions: { edges: [] } } })
    return new Response('not found', { status: 404 })
  },
})
const uploadOrigin = `http://127.0.0.1:${uploads.port}`

// thirdweb reports each wallet connect to its analytics host. Answered here, so nothing leaves.
const guardedFetch = globalThis.fetch
globalThis.fetch = Object.assign((input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (new URL(url, uploadOrigin).hostname === 'c.thirdweb.com') return Promise.resolve(Response.json({}))
  return guardedFetch(input, init)
}, guardedFetch)

// --- Seed, configured as main.tsx configures it for the twin --------------------------------------

const { mock } = await import('bun:test')
// The forked node fetches untouched slots from OP Sepolia, so estimates can pass viem's 10 s default.
const viem = await import('viem')
const realHttp = viem.http
mock.module('viem', () => ({
  ...viem,
  http: (url?: string, config?: Parameters<typeof realHttp>[1]) => realHttp(url, { timeout: RPC_TIMEOUT_MS, ...config }),
}))
const thirdweb = await import('@seedprotocol/publish/thirdweb')
// As publishHarness.ts: the in-app wallet lookup is replaced by the registered wallet.
mock.module('@seedprotocol/publish/thirdweb', () => ({
  ...thirdweb,
  ensureSmartWalletThenPublish: async (item: unknown, _account: unknown, _address: unknown, options?: object) => {
    const { ensureWalletThenPublish } = await import('@seedprotocol/publish')
    return ensureWalletThenPublish(item as never, options)
  },
}))

const dir = fs.mkdtempSync(path.join(tmpdir(), 'permapress-stand-in-claims-'))
const { client, Item } = await import('@seedprotocol/sdk/node')
await client.init({
  config: {
    schema: path.join(repoRoot, 'packages/app/seedSchema.json'),
    filesDir: path.join(dir, '.seed'),
    arweaveDomain: new URL(uploadOrigin).host,
    uploadApiBaseUrl: uploadOrigin,
    eas: { chainId: TWIN_CHAIN_ID, indexerUrl: easGraphqlUrl },
  },
  addresses: [],
  syncFromEasOnAddressChange: false,
})
const publish = await import('@seedprotocol/publish')
publish.initPublish({
  chain,
  rpcUrl,
  easContractAddress: eas,
  schemaRegistryAddress: twin.contracts.schemaRegistry,
  managedAccountFactoryAddress: factoryAddress,
  uploadApiBaseUrl: uploadOrigin,
  arweaveUploadVerificationBaseUrl: uploadOrigin,
  arweaveGraphqlUrl: `${uploadOrigin}/graphql`,
  thirdwebClientId: 'stand-in-claims',
  modularAccountModuleContract: twin.contracts.seedProtocolExecutor,
  useModularExecutor: true,
  autoDeployManagedAccount: true,
  thirdweb: { bundlerUrl, sponsorGas: false, modularWalletMode: 'EOA' },
  maxAutomationExposureWei: 100n * 10n ** 18n,
  getTokenPrices: async () => ({ ethUsd: 3000, arUsd: 10 }),
})
await publish.PublishManager.ready()

const { getClaims, claimsByIdentity } = await import('@seedprotocol/query')
const { CLAIM_ASK_SCHEMA_UID, CLAIM_SCHEMA_UID, getAttestationsFromEas } = await import('@seedprotocol/eas')
const { privateKeyToAccount: thirdwebAccount, smartWallet } = await import('thirdweb/wallets')
const { toPublishWallet } = await import('../packages/app/src/wallet/thirdweb/walletAdminAccount.ts')
const { createIdentity, keepStandInFor } = await import('../packages/app/src/helpers/createIdentity.ts')
const { setAndSave } = await import('../packages/app/src/helpers/propertySave.ts')
const { runPublish } = await import('../packages/app/src/helpers/runPublish.ts')
const { ensureAutomationSchemas } = await import('../packages/app/src/helpers/automationSchemas.ts')
type PublishWallet = import('@seedprotocol/publish').PublishWallet
type SavableProperty = import('../packages/app/src/helpers/propertySave.ts').SavableProperty

// Seed logs every send's gas as `[seed:gas]`; the results are what this prints.
const info = console.info
console.info = (...args: unknown[]) => {
  if (!String(args[0]).startsWith('[seed:gas]')) info(...args)
}

// --- Results --------------------------------------------------------------------------------------

let failures = 0
function check(what: string, ok: boolean, detail = ''): void {
  if (!ok) failures++
  console.log(`${ok ? 'yes ' : 'NO  '} ${what}${detail ? `\n       ${detail}` : ''}`)
}
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

/** Records that `run` is refused with a message matching `expected`, and prints the message. */
async function refused(what: string, expected: RegExp, run: () => Promise<unknown>): Promise<void> {
  const message = await run().then(
    () => null,
    (e: unknown) => (e instanceof Error ? e.message : String(e)),
  )
  check(what, message !== null && expected.test(message), message ?? 'it was accepted')
}

const EAS_ABI = parseAbi([
  'struct Attestation { bytes32 uid; bytes32 schema; uint64 time; uint64 expirationTime; uint64 revocationTime; bytes32 refUID; address recipient; address attester; bool revocable; bytes data; }',
  'function getAttestation(bytes32 uid) view returns (Attestation)',
  'event Attested(address indexed recipient, address indexed attester, bytes32 uid, bytes32 indexed schemaUID)',
])
const REGISTRY_ABI = parseAbi([
  'struct SchemaRecord { bytes32 uid; address resolver; bool revocable; string schema; }',
  'function getSchema(bytes32 uid) view returns (SchemaRecord)',
])
const attestation = (uid: string) =>
  reader.readContract({ address: eas, abi: EAS_ABI, functionName: 'getAttestation', args: [uid as Hex], authorizationList: undefined })
const schemaOf = async (uid: string) =>
  (await reader.readContract({ address: twin.contracts.schemaRegistry as Address, abi: REGISTRY_ABI, functionName: 'getSchema', args: [uid as Hex], authorizationList: undefined })).schema

/** Reads until `done`, since the indexer trails the chain. Returns the last value read. */
async function indexed<T>(read: () => Promise<T>, done: (value: T) => boolean): Promise<T> {
  const deadline = Date.now() + INDEX_TIMEOUT_MS
  for (;;) {
    const value = await read()
    if (done(value) || Date.now() > deadline) return value
    await new Promise((r) => setTimeout(r, 250))
  }
}
const claimOn = async (standInUid: string): Promise<import('@seedprotocol/query').Claim | undefined> => (await getClaims([standInUid], { cache: false })).get(standInUid)

const liveClaimOn = (standInUid: string) => indexed(() => claimOn(standInUid), (claim) => claim !== undefined)

// --- Users ----------------------------------------------------------------------------------------

const fund = (address: string) =>
  reader.request({ method: 'hardhat_setBalance', params: [address, '0x8ac7230489e80000'] } as never) // 10 ETH

/** An admin key, its deployed managed account, and the three wallets the app has for them. */
async function user() {
  const twClient = thirdweb.getClient()
  const eoa = thirdwebAccount({ client: twClient, privateKey: generatePrivateKey() })
  await fund(eoa.address)
  const managed = getAddress(await thirdweb.getSmartWalletAddressForAdmin(eoa.address))
  await fund(managed)
  await thirdweb.deployManagedAccountViaFactory({ adminAddress: eoa.address, signingAccount: eoa })
  if (!(await thirdweb.pollSmartWalletDeployed(managed))) throw new Error(`${managed} didn't deploy`)
  const account = await smartWallet({
    chain: thirdweb.getPublishThirdwebChain(),
    factoryAddress,
    sponsorGas: false,
    overrides: { bundlerUrl, getAccountNonce: thirdweb.seedAccountNonce },
  }).connect({ client: twClient, personalAccount: eoa })
  if (!same(account.address, managed)) throw new Error(`the smart wallet is ${account.address}, not ${managed}`)
  const adminWallet = thirdweb.fromThirdwebAccount(eoa, { kind: 'eoa' })
  return {
    eoa: eoa.address,
    managed,
    /** What syncOwnedAddressesToSeed registers with Seed when the owner connects. */
    registered: toPublishWallet({ account: eoa, publisherAddress: managed }),
    /** The managed wallet, as keyRemoval.ts passes it to Seed's direct records. */
    managedWallet: thirdweb.fromThirdwebAccount(account, { kind: 'smart' }),
    /** The managed wallet signing data items with the admin key, as an app publish sends. */
    publishWallet: {
      signer: adminWallet.signer,
      txSender: thirdweb.fromThirdwebAccount(account, { pinsNonce: true }).txSender,
      kind: 'modular',
    } as PublishWallet,
  }
}
type User = Awaited<ReturnType<typeof user>>

async function connect(u: Pick<User, 'managed' | 'eoa'>, wallet: PublishWallet): Promise<void> {
  await publish.setPublishWallet({
    ...wallet,
    publisherAddress: u.managed.toLowerCase(),
    ownedAddresses: [u.eoa, u.managed],
    dataItemSigner: wallet.signer,
  })
}

async function publishItem(modelName: string, seedLocalId: string, managed: string, keptFor?: string): Promise<string> {
  const find = () => Item.find({ modelName, seedLocalId, waitForReady: true })
  const item = await find()
  if (!item) throw new Error(`no ${modelName} ${seedLocalId}`)
  if (keptFor) await keepStandInFor(item, keptFor)
  const result = await runPublish({
    item: item as never,
    publishMode: 'patch',
    session: undefined,
    getAddressForPublish: async () => managed,
  })
  if (result.outcome !== 'started') throw new Error(`${modelName} didn't start: ${JSON.stringify(result)}`)
  await publish.waitForPublishActor(result.publish, seedLocalId)
  const seedUid = (await find())?.seedUid
  if (!seedUid) throw new Error(`${modelName} published with no seed uid`)
  return seedUid.toLowerCase()
}

/** The attestation since `fromBlock` whose data is `uid`, by `attester`: a relation's value. */
async function relationTo(uid: string, attester: Address, fromBlock: bigint) {
  const logs = parseEventLogs({ abi: EAS_ABI, eventName: 'Attested', logs: await reader.getLogs({ address: eas, fromBlock }) })
  for (const { args } of logs) {
    if (!same(args.attester, attester)) continue
    const found = await attestation(args.uid)
    if (same(found.data, uid)) return { ...found, definition: await schemaOf(found.schema) }
  }
  return undefined
}

/** Publishes a stand-in through whatever wallet is registered, and checks its attester and `keptFor`. */
async function standInFor(owner: User, publicationUid: string, displayName: string, throughExecutor: boolean): Promise<string> {
  const fromBlock = (await reader.getBlockNumber()) + 1n
  const { seedLocalId } = await createIdentity({ displayName, keptFor: publicationUid })
  const uid = await publishItem('Identity', seedLocalId, owner.managed, publicationUid)
  const logs = parseEventLogs({ abi: EAS_ABI, eventName: 'Attested', logs: await reader.getLogs({ address: eas, fromBlock }) })
  const sent = logs.find(({ args }) => same(args.uid, uid))
  const { input } = await reader.getTransaction({ hash: sent!.transactionHash! })
  const executor = twin.contracts.seedProtocolExecutor.slice(2).toLowerCase()
  check(
    throughExecutor ? 'it went through the executor, the only contract a session key may call' : 'it went from the managed account, not the executor',
    input.toLowerCase().includes(executor) === throughExecutor,
  )
  const { attester } = await attestation(uid)
  check('the stand-in is attested by the managed account', same(attester, owner.managed), `attester ${attester}, managed account ${owner.managed}`)
  const keptFor = await relationTo(publicationUid, owner.managed, fromBlock)
  check('its keptFor holds the publication uid', !!keptFor && /kept_for/.test(keptFor.definition), keptFor?.definition ?? 'no attestation holds it')
  return uid
}

const started = Date.now()
const step = (title: string) => console.log(`\n${title} (${Math.round((Date.now() - started) / 1000)} s)`)

async function publishPublication(owner: User): Promise<string> {
  await connect(owner, owner.publishWallet)
  const { missing } = await publish.ensureEasSchemasForModels(['Publication', 'Identity'], owner.managedWallet, { dryRun: true })
  console.log(`     schemas missing before the first publish: ${missing.length ? missing.join('; ') : 'none'}`)
  const draft = await Item.create({ modelName: 'Publication', name: 'Claim check' } as never)
  const uid = await publishItem('Publication', draft.seedLocalId, owner.managed)
  const { attester } = await attestation(uid)
  check('the publication is attested by the managed account', same(attester, owner.managed), `attester ${attester}`)
  return uid
}

async function publishIdentity(u: User, displayName: string): Promise<string> {
  await connect(u, u.publishWallet)
  return publishItem('Identity', (await createIdentity({ displayName })).seedLocalId, u.managed)
}

async function main(): Promise<void> {
  const [owner, contributor] = await Promise.all([user(), user()])
  console.log(`owner       admin ${owner.eoa}, managed account ${owner.managed}`)
  console.log(`contributor admin ${contributor.eoa}, managed account ${contributor.managed}`)

  step('1. A publication and a stand-in, published through the owner’s managed account')
  const publicationUid = await publishPublication(owner)
  const standInUid = await standInFor(owner, publicationUid, 'Jane Doe', false)

  step('2. attestClaimAsk')
  for (const uid of [CLAIM_ASK_SCHEMA_UID, CLAIM_SCHEMA_UID]) {
    console.log(`     schema ${uid} ${(await schemaOf(uid)) ? 'is registered' : 'is missing, so ensureClaimSchemas registers it'}`)
  }
  await publish.ensureClaimSchemas(owner.managedWallet)
  // Registered as the app registers it on connect: the wallet every helper falls back to.
  await connect(owner, owner.registered)
  await refused('without `wallet`, the wallet the app registers is refused', /^This wallet sends as/, () => publish.attestClaimAsk({ standInUid }))
  const ask = await publish.attestClaimAsk({ wallet: owner.managedWallet, standInUid })
  const askAttester = (await attestation(ask.uid)).attester
  check('with the managed wallet, the Ask’s attester is the stand-in’s', same(askAttester, owner.managed), `attester ${askAttester}`)

  step('3. attestClaim from a contributor with an identity of their own')
  const identityUid = await publishIdentity(contributor, 'Jane D.')
  await connect(contributor, contributor.registered)
  const answer = { identityUid, askUid: ask.uid, askKey: ask.askKey }
  await refused('without `wallet`, the wallet the app registers is refused', /^This wallet sends as/, () => publish.attestClaim(answer))
  const claim = await publish.attestClaim({ ...answer, wallet: contributor.managedWallet })
  const claimAttester = (await attestation(claim.uid)).attester
  check('the Claim’s attester is the contributor’s managed account', same(claimAttester, contributor.managed), `attester ${claimAttester}`)
  const live = await liveClaimOn(standInUid)
  check(
    'getClaims returns it',
    same(live?.claimUid, claim.uid) && same(live?.identityUid, identityUid) && same(live?.askUid, ask.uid),
    JSON.stringify(live ?? null),
  )
  const held = await claimsByIdentity(identityUid, { cache: false })
  check('claimsByIdentity returns the stand-in', held.length === 1 && same(held[0], standInUid), JSON.stringify(held))

  step('4. Ending a claim')
  await refused('revokeClaim without `wallet` is refused', /^This wallet sends as/, () => publish.revokeClaim({ uid: claim.uid }))
  await publish.revokeClaim({ wallet: contributor.managedWallet, uid: claim.uid })
  check('revokeClaim ends it in getClaims', !(await indexed(() => claimOn(standInUid), (c) => !c)))
  const secondAsk = await publish.attestClaimAsk({ wallet: owner.managedWallet, standInUid })
  const secondClaim = await publish.attestClaim({
    wallet: contributor.managedWallet,
    identityUid,
    askUid: secondAsk.uid,
    askKey: secondAsk.askKey,
  })
  check('a second Ask can be claimed', same((await liveClaimOn(standInUid))?.claimUid, secondClaim.uid))
  await connect(owner, owner.registered)
  await refused('revokeClaimAsk without `wallet` is refused', /^This wallet sends as/, () => publish.revokeClaimAsk({ uid: secondAsk.uid }))
  await publish.revokeClaimAsk({ wallet: owner.managedWallet, uid: secondAsk.uid })
  check('revokeClaimAsk ends it in getClaims', !(await indexed(() => claimOn(standInUid), (c) => !c)))
  check('claimsByIdentity is empty again', (await claimsByIdentity(identityUid, { cache: false })).length === 0)

  step('5. The owner’s claim for an identity of their own')
  const ownUid = await publishIdentity(owner, 'The owner')
  await connect(owner, owner.registered)
  await refused('without `wallet`, the wallet the app registers is refused', /^This wallet sends as/, () =>
    publish.attestClaim({ identityUid: ownUid, standInUid }),
  )
  const own = await publish.attestClaim({ wallet: owner.managedWallet, identityUid: ownUid, standInUid })
  const ownAttester = (await attestation(own.uid)).attester
  check('with the managed wallet, its attester is the managed account', same(ownAttester, owner.managed), `attester ${ownAttester}`)
  const ownLive = await liveClaimOn(standInUid)
  check('getClaims returns it with no Ask', same(ownLive?.claimUid, own.uid) && ownLive?.askUid === null, JSON.stringify(ownLive ?? null))
}

async function sessionKeyMain(): Promise<void> {
  const [owner, contributor] = await Promise.all([user(), user()])
  step('6. A stand-in published by an Auto-publish session key')
  const publicationUid = await publishPublication(owner)
  const identityUid = await publishIdentity(contributor, 'John R.')
  await publish.ensureClaimSchemas(owner.managedWallet)
  const { registered } = await ensureAutomationSchemas({ account: owner.managedWallet })
  console.log(`     Turn on's ensureAutomationSchemas registered: ${registered.length ? registered.join('; ') : 'nothing'}`)
  const sessionKey = generatePrivateKey()
  const sessionAccount = thirdwebAccount({ client: thirdweb.getClient(), privateKey: sessionKey })
  await publish.enrollPublishAutomation({
    managedAddress: owner.managed,
    sessionKeyAddress: sessionAccount.address,
    // The admin key signs the grant and the managed account sends it.
    userWallet: owner.publishWallet,
    admin: owner.registered,
  })
  // As feed-publish's buildAutomationWallet.
  const sessionSmart = await smartWallet({
    chain: thirdweb.getPublishThirdwebChain(),
    factoryAddress,
    sponsorGas: false,
    overrides: { accountAddress: owner.managed, bundlerUrl, getAccountNonce: thirdweb.seedAccountNonce },
  }).connect({ client: thirdweb.getClient(), personalAccount: sessionAccount })
  const sessionWallet: PublishWallet = {
    ...thirdweb.fromThirdwebAccount(sessionSmart, { pinsNonce: true }),
    signer: thirdweb.fromThirdwebAccount(sessionAccount, { kind: 'eoa' }).signer,
  }
  await connect({ managed: owner.managed, eoa: owner.eoa }, sessionWallet)
  const keyStandInUid = await standInFor(owner, publicationUid, 'John Roe', true)
  await connect(owner, owner.registered)
  const keyAsk = await publish.attestClaimAsk({ wallet: owner.managedWallet, standInUid: keyStandInUid })
  const keyAskAttester = (await attestation(keyAsk.uid)).attester
  check('the owner’s managed wallet can ask for it', same(keyAskAttester, owner.managed), `attester ${keyAskAttester}`)
  const keyClaim = await publish.attestClaim({
    wallet: contributor.managedWallet,
    identityUid,
    askUid: keyAsk.uid,
    askKey: keyAsk.askKey,
  })
  check('and the contributor’s Claim is live', same((await liveClaimOn(keyStandInUid))?.claimUid, keyClaim.uid))
}

/** The app's own reads and writes. Its managed wallet and the page's address are stood in for. */
async function appFunctions(owner: User, contributor: User, standInUid: string, identityUid: string): Promise<void> {
  let sender = owner
  const seedAccount = await import('~/wallet/seedAccount')
  mock.module('~/wallet/seedAccount', () => ({ ...seedAccount, connectManagedWallet: async () => sender.managedWallet }))
  const keys = await import('~/claim/claimKeys')
  mock.module('~/claim/claimKeys', () => ({ ...keys, claimLink: (uid: string, key: string) => `/claim/${uid}#${key}` }))
  const app = await import('~/claim/standInClaims')
  const state = async () => (await app.readStandInClaims([standInUid])).get(standInUid)!

  await app.askToClaim(standInUid)
  const { askUid, link } = await app.askToClaim(standInUid)
  const asked = await state()
  check('askToClaim leaves one Ask, with its link', asked.kind === 'asked' && asked.link === link && asked.askUids.length === 1, JSON.stringify({ ...asked, link: null }))
  const answered = await publish.attestClaim({ wallet: contributor.managedWallet, identityUid, askUid, askKey: keys.claimKeyFor(askUid)! })
  await indexed(() => claimOn(standInUid), (c) => same(c?.claimUid, answered.uid))
  check('readClaimLink says who claimed it', (await app.readClaimLink(askUid)).kind === 'claimed')
  sender = contributor
  await app.giveBack(answered.uid)
  check('giveBack: the owner reads who gave it back', JSON.stringify(await state()).includes(identityUid) && (await state()).kind === 'none')
  check('and the link says so', (await app.readClaimLink(askUid)).kind === 'givenBack')
  sender = owner
  const next = await app.askToClaim(standInUid)
  await publish.attestClaim({ wallet: contributor.managedWallet, identityUid, askUid: next.askUid, askKey: keys.claimKeyFor(next.askUid)! })
  await indexed(() => claimOn(standInUid), (c) => !!c)
  await app.endAsOwner(standInUid)
  check('endAsOwner ends the claim', !(await indexed(() => claimOn(standInUid), (c) => !c)))
  check('and the link says so', (await app.readClaimLink(next.askUid)).kind === 'ended')
}

/** Why ending a claim revokes every live Ask (0348), and what a second Claim on one Ask does. */
async function asksMain(): Promise<void> {
  const [owner, first, second] = await Promise.all([user(), user(), user()])
  step('7. Two Asks on one stand-in, and a link used twice')
  const publicationUid = await publishPublication(owner)
  const standInUid = await standInFor(owner, publicationUid, 'Jane Doe', false)
  const draft = await Item.create({ modelName: 'Post', title: 'Low tide at the old cannery' } as never)
  const written = await Item.find({ modelName: 'Post', seedLocalId: draft.seedLocalId, waitForReady: true })
  if (!written) throw new Error('no post draft')
  const fields = (written as unknown as { allProperties: Record<string, SavableProperty> }).allProperties
  await setAndSave(fields.authors!, [standInUid])
  await setAndSave(fields.publication!, publicationUid)
  const postUid = await publishItem('Post', draft.seedLocalId, owner.managed)
  const firstUid = await publishIdentity(first, 'Jane D.')
  const secondUid = await publishIdentity(second, 'Not Jane')
  await publish.ensureClaimSchemas(owner.managedWallet)

  const asks = [
    await publish.attestClaimAsk({ wallet: owner.managedWallet, standInUid }),
    await publish.attestClaimAsk({ wallet: owner.managedWallet, standInUid }),
  ] as const
  const older = await publish.attestClaim({ wallet: first.managedWallet, identityUid: firstUid, askUid: asks[0].uid, askKey: asks[0].askKey })
  const newer = await publish.attestClaim({ wallet: second.managedWallet, identityUid: secondUid, askUid: asks[1].uid, askKey: asks[1].askKey })
  const liveIs = (uid: string) => indexed(() => claimOn(standInUid), (c) => same(c?.claimUid, uid))
  check('with a claim on each Ask, the newer one is live', same((await liveIs(newer.uid))?.claimUid, newer.uid))
  await publish.revokeClaimAsk({ wallet: owner.managedWallet, uid: asks[1].uid })
  check('revoking only the newer Ask brings the older claim back', same((await liveIs(older.uid))?.claimUid, older.uid))
  await publish.revokeClaimAsk({ wallet: owner.managedWallet, uid: asks[0].uid })
  check('revoking both leaves none', !(await indexed(() => claimOn(standInUid), (c) => !c)))

  await appFunctions(owner, first, standInUid, firstUid)

  const ask = await publish.attestClaimAsk({ wallet: owner.managedWallet, standInUid })
  const used = await publish.attestClaim({ wallet: first.managedWallet, identityUid: firstUid, askUid: ask.uid, askKey: ask.askKey })
  await liveIs(used.uid)
  const again = await publish.attestClaim({ wallet: second.managedWallet, identityUid: secondUid, askUid: ask.uid, askKey: ask.askKey })
  // Wait for the indexer to have the second Claim, or the first being live would prove nothing.
  await indexed(() => getAttestationsFromEas({ schemaUids: [CLAIM_SCHEMA_UID], ids: [again.uid] }), (found) => found.length === 1)
  check('a second Claim on a used Ask is accepted by EAS and never live', same((await claimOn(standInUid))?.claimUid, used.uid))
  console.log(`     left for the Reader: stand-in ${standInUid}, claimed by ${firstUid}, post ${postUid}, publication ${publicationUid}`)
}

try {
  await (process.argv.includes('--session-key') ? sessionKeyMain() : process.argv.includes('--asks') ? asksMain() : main())
} catch (e) {
  failures++
  console.error(`live:stand-in-claims: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`)
} finally {
  publish.PublishManager.stopAll()
  await publish.setPublishWallet(null)
  await client.stop()
  uploads.stop(true)
  fs.rmSync(dir, { recursive: true, force: true })
}
console.log(failures ? `\n${failures} failed.` : '\nEvery check passed.')
process.exit(failures ? 1 : 0)
