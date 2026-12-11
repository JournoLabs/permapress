/**
 * Registers the Seed schemas PermaPress needs on its chain when they are missing: today the
 * `licenseOffer` schema (Seed ADR 0039), which a Publish with a licence needs. On a chain that has
 * them it only reads, so deploy runs it on every deploy and the dev server on every twin start.
 *
 *   bun scripts/ensure-chain-schemas.ts           the chain from CHAIN and CHAIN_*, or VITE_CHAIN and
 *                                                 VITE_CHAIN_* (default OP Sepolia)
 *   bun scripts/ensure-chain-schemas.ts --twin    the twin, from twin.json (SEED_TWIN_JSON)
 *
 * Registering sends two transactions (the schema and its name) through Seed's
 * `ensureLicenseOfferSchema`, so it needs a funded key that isn't a session key: CHAIN_SETUP_KEY,
 * never printed, or on the twin twin.json's first account. With a schema missing and no key it
 * exits 1 and says so. On OP Sepolia the schema has been registered since 2026-11-24.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPublicClient, createWalletClient, defineChain, http, isHex, zeroHash, type Hex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { resolveChainProfile, serverRpcUrl, type ChainProfile } from '../packages/imprint/src/chain.ts'
import { defaultTwinJsonPath, loopback, readTwinJson, type TwinJson } from '../packages/vite-config/src/twin.ts'

const repoRoot = path.resolve(fileURLToPath(import.meta.url), '../..')

const SCHEMA_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'getSchema',
    stateMutability: 'view',
    inputs: [{ name: 'uid', type: 'bytes32' }],
    outputs: [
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
  },
] as const

type Target = {
  label: string
  id: number
  name: string
  rpcUrl: string
  easAddress: string
  schemaRegistryAddress: string
  key: string | undefined
}

function fail(message: string): never {
  console.error(`ensure-chain-schemas: ${message}`)
  process.exit(1)
}

function twinTarget(): Target {
  const file = process.env.SEED_TWIN_JSON?.trim() || defaultTwinJsonPath(repoRoot)
  const twin = readTwinJson(file) as TwinJson & { accounts?: Array<{ privateKey?: string }> }
  return {
    label: `the twin (chain ${twin.chainId})`,
    id: twin.chainId,
    name: 'Seed twin',
    rpcUrl: loopback(twin.rpcUrl),
    easAddress: twin.contracts.eas,
    schemaRegistryAddress: twin.contracts.schemaRegistry,
    // Hardhat's well-known dev accounts, funded by `twin:up`.
    key: twin.accounts?.[0]?.privateKey,
  }
}

function envTarget(): Target {
  // VITE_CHAIN*: deploy passes the web build's pulled Vercel env, so this is the chain it builds for.
  const profile: ChainProfile = resolveChainProfile((key) => process.env[key] ?? process.env[`VITE_${key}`])
  const rpcUrl = serverRpcUrl(profile)
  if (!rpcUrl) fail(`${profile.name} has no RPC URL; set CHAIN_RPC_URL or CHAIN_PUBLIC_RPC_URL.`)
  return {
    label: `${profile.name} (chain ${profile.id})`,
    id: profile.id,
    name: profile.name,
    rpcUrl,
    easAddress: profile.easAddress,
    schemaRegistryAddress: profile.schemaRegistryAddress,
    key: process.env.CHAIN_SETUP_KEY?.trim() || undefined,
  }
}

const target = process.argv.includes('--twin') ? twinTarget() : envTarget()
const chain = defineChain({
  id: target.id,
  name: target.name,
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [target.rpcUrl] } },
})

const { LICENSE_OFFER_SCHEMA_UID, LICENSE_OFFER_SCHEMA_NAME } = await import('@seedprotocol/eas')

const reader = createPublicClient({ chain, transport: http(target.rpcUrl) })
const record = await reader.readContract({
  address: target.schemaRegistryAddress as Hex,
  abi: SCHEMA_REGISTRY_ABI,
  functionName: 'getSchema',
  args: [LICENSE_OFFER_SCHEMA_UID as Hex],
  // viem requires the key when strictNullChecks is off.
  authorizationList: undefined,
})
if (record.uid !== zeroHash) {
  console.log(`ensure-chain-schemas: ${LICENSE_OFFER_SCHEMA_NAME} is registered on ${target.label}.`)
  process.exit(0)
}

if (!target.key) {
  fail(
    `${LICENSE_OFFER_SCHEMA_NAME} (${LICENSE_OFFER_SCHEMA_UID}) is not registered on ${target.label}, and ` +
      'CHAIN_SETUP_KEY is unset. Set it to a funded key on this chain and deploy again.',
  )
}
const key = target.key.startsWith('0x') ? target.key : `0x${target.key}`
if (!isHex(key) || key.length !== 66) fail('the setup key is not a 32-byte hex private key.')

const publish = await import('@seedprotocol/publish')
publish.initPublish({
  chain,
  rpcUrl: target.rpcUrl,
  easContractAddress: target.easAddress,
  schemaRegistryAddress: target.schemaRegistryAddress,
  // Nothing is uploaded here, but initPublish asks for the upload API of Seed's default store.
  uploadApiBaseUrl: '/unused',
})
const account = privateKeyToAccount(key)
const walletClient = createWalletClient({ account, chain, transport: http(target.rpcUrl) })
const wallet = publish.fromViemWalletClient(walletClient as never, { chain: chain as never })

console.log(`ensure-chain-schemas: registering ${LICENSE_OFFER_SCHEMA_NAME} on ${target.label} from ${account.address}…`)
await publish.ensureLicenseOfferSchema(wallet)
console.log(`ensure-chain-schemas: ${LICENSE_OFFER_SCHEMA_NAME} registered and named on ${target.label}.`)
process.exit(0)
