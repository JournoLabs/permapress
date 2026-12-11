/**
 * The chain a host reads and seals on. Everything outside this file reads a profile; nothing
 * else names a chain. See "Design: Permapress without a fixed chain".
 *
 * No thirdweb or viem here — the site and Node scripts import Imprint too. The app builds its
 * thirdweb chain from the profile in `packages/app/src/helpers/chain.ts`.
 */

export type ChainProfile = {
  /** Preset key the profile started from. */
  preset: string
  id: number
  name: string
  nativeCurrency: { name: string; symbol: string; decimals: number }
  testnet: boolean
  /** Public JSON-RPC, for servers that can't use a domain-locked thirdweb client id. */
  publicRpcUrl: string | null
  /** Explicit RPC override. Unset: the app uses thirdweb's edge RPC for `id`. */
  rpcUrl: string | null
  /** EAS GraphQL indexer. */
  easGraphqlUrl: string | null
  easAddress: string
  schemaRegistryAddress: string
  /** ERC-4337 bundler / paymaster. Unset: thirdweb's hosted ones for `id`. */
  bundlerUrl: string | null
  paymasterUrl: string | null
  /** A dev chain or one reached through a loopback RPC (`isLocalChain`), such as a fork. */
  local: boolean
  /**
   * The native currency has a market price, so a publish can show what it costs. Off for a local
   * chain: its ETH is free, and a dollar figure would be invented (principle 3, 0131).
   */
  priced: boolean
  /**
   * thirdweb hosts a paymaster and its EIP-7702 service for this chain, so in-app wallets can be
   * gas-sponsored. Off for a local chain: accounts pay their own gas through `bundlerUrl`.
   */
  thirdwebHosted: boolean
  explorer: {
    /** `${base}/${address}`. Null: no public explorer, so no link. */
    address: string | null
    /** `${base}/${uid}`. Null: no public explorer, so no seal link. */
    attestation: string | null
  }
}

export const DEFAULT_CHAIN_PRESET = 'op-sepolia'

export const CHAIN_PRESETS: Record<string, ChainProfile> = {
  'op-sepolia': {
    preset: 'op-sepolia',
    id: 11155420,
    name: 'OP Sepolia',
    nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
    testnet: true,
    publicRpcUrl: 'https://sepolia.optimism.io',
    rpcUrl: null,
    easGraphqlUrl: 'https://optimism-sepolia.easscan.org/graphql',
    easAddress: '0x4200000000000000000000000000000000000021',
    schemaRegistryAddress: '0x4200000000000000000000000000000000000020',
    bundlerUrl: null,
    paymasterUrl: null,
    local: false,
    priced: true,
    thirdwebHosted: true,
    explorer: {
      address: 'https://sepolia-optimism.etherscan.io/address',
      attestation: 'https://optimism-sepolia.easscan.org/attestation/view',
    },
  },
  /**
   * seed-protocol's local twin: OP Sepolia forked under its own chain id. Endpoints change per
   * checkout, so they come from `.twin/twin.json` (the Vite twin plugin sets the overrides); this
   * preset only carries what is fixed. Dev builds only — see "Design: Permapress without a fixed chain".
   */
  twin: {
    preset: 'twin',
    id: 31337,
    name: 'Seed twin',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    testnet: true,
    publicRpcUrl: null,
    rpcUrl: null,
    easGraphqlUrl: null,
    easAddress: '0x4200000000000000000000000000000000000021',
    schemaRegistryAddress: '0x4200000000000000000000000000000000000020',
    bundlerUrl: null,
    paymasterUrl: null,
    local: true,
    priced: false,
    thirdwebHosted: false,
    explorer: { address: null, attestation: null },
  },
}

/**
 * Reads one unprefixed key (`CHAIN`, `CHAIN_ID`, …). Each host supplies its own prefix and
 * sources: `VITE_` in the SPA, `PUBLIC_` on the site, `window.ENV` on desktop.
 */
export type ChainEnvReader = (key: string) => string | undefined

function read(env: ChainEnvReader, key: string): string | undefined {
  const v = env(key)?.trim()
  return v ? v : undefined
}

/** `none` turns a URL off (no explorer, no indexer); unset keeps the preset's. */
function readUrl(env: ChainEnvReader, key: string, fallback: string | null): string | null {
  const v = read(env, key)
  if (v === undefined) return fallback
  if (v.toLowerCase() === 'none') return null
  return v.replace(/\/$/, '')
}

const LOCAL_CHAIN_IDS = new Set([31337, 1337])

/**
 * A dev chain (Anvil / Hardhat ids) or any chain reached through a loopback or `.localhost` RPC,
 * such as a fork. Same test as Seed's `isLocalThirdwebChain`: thirdweb's hosted bundler, paymaster
 * and EIP-7702 service can't reach these, and their ETH has no price.
 */
export function isLocalChain(id: number, rpcUrl: string | null): boolean {
  if (LOCAL_CHAIN_IDS.has(id)) return true
  if (!rpcUrl) return false
  try {
    const host = new URL(rpcUrl).hostname.replace(/^\[|\]$/g, '')
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.localhost')
  } catch {
    return false
  }
}

/** `1` / `true` is on, anything else set is off; unset keeps the preset's. */
function readFlag(env: ChainEnvReader, key: string): boolean | undefined {
  const v = read(env, key)?.toLowerCase()
  return v === undefined ? undefined : v === '1' || v === 'true'
}

/**
 * Preset (`CHAIN`, default `op-sepolia`) plus per-field overrides. A preset that doesn't exist
 * throws: building against the wrong chain silently is worse than not building.
 */
export function resolveChainProfile(env: ChainEnvReader): ChainProfile {
  const presetKey = read(env, 'CHAIN') ?? DEFAULT_CHAIN_PRESET
  const base = CHAIN_PRESETS[presetKey]
  if (!base) {
    throw new Error(
      `Unknown chain preset "${presetKey}". Known: ${Object.keys(CHAIN_PRESETS).join(', ')}.`,
    )
  }

  const idRaw = read(env, 'CHAIN_ID')
  const id = idRaw === undefined ? base.id : Number(idRaw)
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`CHAIN_ID must be a positive integer, got "${idRaw}".`)
  }


  const publicRpcUrl = readUrl(env, 'CHAIN_PUBLIC_RPC_URL', base.publicRpcUrl)
  const rpcUrl = readUrl(env, 'CHAIN_RPC_URL', base.rpcUrl)
  // A local chain has no priced ETH and no thirdweb services, whatever the preset says.
  const local = isLocalChain(id, rpcUrl ?? publicRpcUrl)

  return {
    preset: presetKey,
    id,
    name: read(env, 'CHAIN_NAME') ?? base.name,
    nativeCurrency: {
      name: read(env, 'CHAIN_CURRENCY_NAME') ?? base.nativeCurrency.name,
      symbol: read(env, 'CHAIN_CURRENCY_SYMBOL') ?? base.nativeCurrency.symbol,
      decimals: base.nativeCurrency.decimals,
    },
    testnet: readFlag(env, 'CHAIN_TESTNET') ?? base.testnet,
    publicRpcUrl,
    rpcUrl,
    easGraphqlUrl: readUrl(env, 'CHAIN_EAS_GRAPHQL_URL', base.easGraphqlUrl),
    easAddress: read(env, 'CHAIN_EAS_ADDRESS') ?? base.easAddress,
    schemaRegistryAddress: read(env, 'CHAIN_SCHEMA_REGISTRY_ADDRESS') ?? base.schemaRegistryAddress,
    bundlerUrl: readUrl(env, 'CHAIN_BUNDLER_URL', base.bundlerUrl),
    paymasterUrl: readUrl(env, 'CHAIN_PAYMASTER_URL', base.paymasterUrl),
    local,
    priced: readFlag(env, 'CHAIN_PRICED') ?? (base.priced && !local),
    thirdwebHosted: readFlag(env, 'CHAIN_THIRDWEB_HOSTED') ?? (base.thirdwebHosted && !local),
    explorer: {
      address: readUrl(env, 'CHAIN_ADDRESS_EXPLORER', base.explorer.address),
      attestation: readUrl(env, 'CHAIN_ATTESTATION_EXPLORER', base.explorer.attestation),
    },
  }
}

/** RPC a server should use: the override, else the public one. */
export function serverRpcUrl(profile: ChainProfile): string | null {
  return profile.rpcUrl ?? profile.publicRpcUrl
}

let active: ChainProfile = CHAIN_PRESETS[DEFAULT_CHAIN_PRESET]

/** Hosts call this once at boot, before rendering. Unset: OP Sepolia. */
export function setChainProfile(profile: ChainProfile): void {
  active = profile
}

export function getChainProfile(): ChainProfile {
  return active
}

export function explorerAddressUrl(
  address: string,
  profile: ChainProfile = active,
): string | null {
  const base = profile.explorer.address
  return base ? `${base}/${address}` : null
}

export function explorerAttestationUrl(
  uid: string,
  profile: ChainProfile = active,
): string | null {
  const base = profile.explorer.attestation
  return base ? `${base}/${uid}` : null
}
