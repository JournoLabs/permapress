import type { PublishConfig } from '@seedprotocol/publish'
import type { SeedConfig } from '@seedprotocol/sdk'
import {
  CHAIN_PRESETS,
  DEFAULT_CHAIN_PRESET,
  resolveChainProfile,
  serverRpcUrl,
  setChainProfile,
  type ChainProfile,
} from '@permapress/imprint'
import { readRuntimeEnv } from '~/platform/runtimeEnv'

/**
 * The app's chain. Nothing else may import `viem/chains` (ESLint enforces it): read
 * `appChainProfile` instead. Thirdweb's chain object is made from it in `wallet/thirdweb/appChain.ts`,
 * the one file that may import `thirdweb/chains`; Thirdweb itself stays inside `wallet/thirdweb/`.
 *
 * Keys are read with `readRuntimeEnv` (desktop `window.ENV`, then `VITE_${key}`). Unset: OP Sepolia.
 */
function readChainEnv(key: string): string | undefined {
  const value = readRuntimeEnv(key)
  if (value) return value
  // Older name for the attestation explorer base; kept so existing deployments don't change.
  if (key === 'CHAIN_ATTESTATION_EXPLORER') return import.meta.env.VITE_EAS_ATTESTATION_VIEW_BASE
  return undefined
}

export const appChainProfile: ChainProfile = resolveChainProfile(readChainEnv)

// The twin preset gets its endpoints from the dev-only Vite twin plugin; a packaged build (e.g.
// desktop launched with CHAIN=twin in its shell) would have none of them.
if (appChainProfile.preset === 'twin' && !import.meta.env.DEV) {
  throw new Error('CHAIN=twin is for dev builds only (bun run dev:web:twin / dev:desktop:twin).')
}

// Imprint and the reader build seal links from the active profile.
setChainProfile(appChainProfile)

/** OP Sepolia, the chain Seed's own defaults describe. */
const OP_SEPOLIA_ID = CHAIN_PRESETS[DEFAULT_CHAIN_PRESET].id

/**
 * Same chain and indexer as the OP Sepolia preset: the data every existing local database holds.
 * An RPC override alone doesn't change that; a fork has to bring its own indexer.
 */
function readsOpSepolia(profile: ChainProfile): boolean {
  return (
    profile.id === OP_SEPOLIA_ID &&
    profile.easGraphqlUrl === CHAIN_PRESETS[DEFAULT_CHAIN_PRESET].easGraphqlUrl
  )
}

type ViemChain = NonNullable<PublishConfig['chain']>

function toViemChain(profile: ChainProfile): ViemChain {
  const rpc = serverRpcUrl(profile)
  if (!rpc) {
    throw new Error(`No RPC for chain ${profile.id}: set CHAIN_RPC_URL or CHAIN_PUBLIC_RPC_URL.`)
  }
  return {
    id: profile.id,
    name: profile.name,
    nativeCurrency: profile.nativeCurrency,
    rpcUrls: { default: { http: [rpc] } },
    testnet: profile.testnet,
  }
}

export type PublishChainConfig = Pick<
  PublishConfig,
  | 'chain'
  | 'rpcUrl'
  | 'easContractAddress'
  | 'schemaRegistryAddress'
  | 'managedAccountFactoryAddress'
  | 'thirdweb'
>

/**
 * Seed's in-app wallet settings. On a thirdweb-hosted chain, Seed's defaults (thirdweb's bundler,
 * sponsored gas, EIP-7702 admin sends) apply unless the profile names a bundler. Elsewhere none of
 * those services exist: the chain's own bundler, no sponsorship, and plain-EOA admin sends, so the
 * accounts must hold ETH.
 */
function thirdwebWalletOptions(profile: ChainProfile): PublishConfig['thirdweb'] {
  if (profile.thirdwebHosted) {
    return profile.bundlerUrl ? { bundlerUrl: profile.bundlerUrl } : undefined
  }
  if (!profile.bundlerUrl) {
    throw new Error(
      `${profile.name} (chain ${profile.id}) has no thirdweb-hosted bundler. Set CHAIN_BUNDLER_URL.`,
    )
  }
  return { bundlerUrl: profile.bundlerUrl, sponsorGas: false, modularWalletMode: 'EOA' }
}

/**
 * Chain fields for `initPublish`. On OP Sepolia `chain` stays unset so Seed keeps viem's full
 * definition. The factory comes from `THIRDWEB_ACCOUNT_FACTORY_ADDRESS`, which on OP Sepolia equals
 * Seed's built-in one. We always publish through the modular executor, which needs a factory, so
 * another chain without one fails here rather than at the first publish.
 *
 * The profile's bundler goes to Seed's thirdweb wallets (`thirdweb.bundlerUrl`), never to the
 * top-level `bundlerUrl`: that one switches Seed to its permissionless EIP-7702 sender.
 */
export function getPublishChainConfig(
  profile: ChainProfile = appChainProfile,
  factoryAddress: string | undefined = readChainEnv('THIRDWEB_ACCOUNT_FACTORY_ADDRESS'),
): PublishChainConfig {
  const managedAccountFactoryAddress = factoryAddress?.trim()
  if (!managedAccountFactoryAddress && profile.id !== OP_SEPOLIA_ID) {
    throw new Error(
      `No account factory for ${profile.name} (chain ${profile.id}). Set VITE_THIRDWEB_ACCOUNT_FACTORY_ADDRESS.`,
    )
  }
  const chain = profile.id === OP_SEPOLIA_ID ? {} : { chain: toViemChain(profile) }
  const thirdweb = thirdwebWalletOptions(profile)
  return {
    ...chain,
    ...(profile.rpcUrl ? { rpcUrl: profile.rpcUrl } : {}),
    easContractAddress: profile.easAddress,
    schemaRegistryAddress: profile.schemaRegistryAddress,
    ...(managedAccountFactoryAddress ? { managedAccountFactoryAddress } : {}),
    ...(thirdweb ? { thirdweb } : {}),
  }
}

/**
 * `SeedConfig` fields that name the chain. Seed records the chain in its local database and
 * refuses another, but compares chain ids only, so a fork that keeps OP Sepolia's id still needs
 * its own folder. `.seed` stays OP Sepolia's: existing users keep their data.
 */
export function getSeedChainConfig(
  profile: ChainProfile = appChainProfile,
): Required<Pick<SeedConfig, 'eas' | 'filesDir'>> {
  return {
    eas: {
      chainId: profile.id,
      ...(profile.easGraphqlUrl ? { indexerUrl: profile.easGraphqlUrl } : {}),
    },
    filesDir: readsOpSepolia(profile) ? '.seed' : `.seed-${profile.id}`,
  }
}
