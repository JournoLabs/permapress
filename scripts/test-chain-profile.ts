/**
 * Unit tests for chain profile resolution ("Design: Permapress without a fixed chain").
 * Run: bun scripts/test-chain-profile.ts  (from repo root)
 */
import assert from 'node:assert/strict'
import {
  CHAIN_PRESETS,
  DEFAULT_CHAIN_PRESET,
  resolveChainProfile,
  isLocalChain,
  serverRpcUrl,
  setChainProfile,
  getChainProfile,
  explorerAddressUrl,
  explorerAttestationUrl,
  easAttestationUrl,
} from '@permapress/imprint'
import { getPublishChainConfig, getSeedChainConfig } from '../packages/app/src/helpers/chain'
import {
  isTwinRequested,
  loopback,
  twinEnv,
  twinLocalApiOrigin,
  type TwinJson,
} from '../packages/vite-config/src/twin'
import { seedTwinConfig } from '@seedprotocol/publish'

const env = (vars: Record<string, string>) => (key: string) => vars[key]
const UID = `0x${'ab'.repeat(32)}`

// Default: OP Sepolia, unchanged.
{
  const p = resolveChainProfile(env({}))
  assert.deepEqual(p, CHAIN_PRESETS['op-sepolia'])
  assert.equal(p.id, 11155420)
  // chain.ts takes OP Sepolia's id from the default preset.
  assert.equal(CHAIN_PRESETS[DEFAULT_CHAIN_PRESET].id, 11155420)
  assert.equal(p.rpcUrl, null)
  assert.equal(serverRpcUrl(p), 'https://sepolia.optimism.io')
  assert.equal(
    explorerAttestationUrl(UID, p),
    `https://optimism-sepolia.easscan.org/attestation/view/${UID}`,
  )
  assert.equal(
    explorerAddressUrl('0x1', p),
    'https://sepolia-optimism.etherscan.io/address/0x1',
  )
}

// A local fork: own chain id, own RPC, no public explorers.
{
  const p = resolveChainProfile(
    env({
      CHAIN_ID: '31337',
      CHAIN_NAME: 'Local fork',
      CHAIN_RPC_URL: 'http://127.0.0.1:8545/',
      CHAIN_EAS_GRAPHQL_URL: 'http://127.0.0.1:4000/graphql',
      CHAIN_BUNDLER_URL: 'http://127.0.0.1:4337',
      CHAIN_ADDRESS_EXPLORER: 'none',
      CHAIN_ATTESTATION_EXPLORER: ' NONE ',
    }),
  )
  assert.equal(p.preset, 'op-sepolia')
  assert.equal(p.local, true)
  assert.equal(p.id, 31337)
  assert.equal(p.name, 'Local fork')
  assert.equal(p.rpcUrl, 'http://127.0.0.1:8545')
  assert.equal(serverRpcUrl(p), 'http://127.0.0.1:8545')
  assert.equal(p.easGraphqlUrl, 'http://127.0.0.1:4000/graphql')
  assert.equal(p.bundlerUrl, 'http://127.0.0.1:4337')
  // The fork keeps OP Sepolia's predeploys.
  assert.equal(p.easAddress, '0x4200000000000000000000000000000000000021')
  assert.equal(explorerAddressUrl('0x1', p), null)
  assert.equal(explorerAttestationUrl(UID, p), null)
}

// Blank values fall back to the preset; bad input throws.
{
  assert.equal(resolveChainProfile(env({ CHAIN_ID: '  ', CHAIN: '' })).id, 11155420)
  assert.throws(() => resolveChainProfile(env({ CHAIN: 'nope' })), /Unknown chain preset "nope"/)
  assert.throws(() => resolveChainProfile(env({ CHAIN_ID: 'abc' })), /CHAIN_ID/)
  assert.throws(() => resolveChainProfile(env({ CHAIN_ID: '-1' })), /CHAIN_ID/)
}

// Imprint's seal link follows the active profile.
{
  assert.equal(getChainProfile().id, 11155420)
  assert.match(easAttestationUrl(UID) ?? '', /optimism-sepolia\.easscan\.org/)
  setChainProfile(resolveChainProfile(env({ CHAIN_ATTESTATION_EXPLORER: 'none' })))
  assert.equal(easAttestationUrl(UID), null)
  setChainProfile(CHAIN_PRESETS['op-sepolia'])
}

// Seed config from the profile (PR D). OP Sepolia keeps `.seed` and Seed's own viem chain.
{
  const op = CHAIN_PRESETS['op-sepolia']
  const FACTORY = '0x76F47D88bfaf670F5208911181fCDC0E160cb16d'

  assert.deepEqual(getSeedChainConfig(op), {
    eas: { chainId: 11155420, indexerUrl: 'https://optimism-sepolia.easscan.org/graphql' },
    filesDir: '.seed',
  })
  const opPublish = getPublishChainConfig(op, '')
  assert.equal(opPublish.chain, undefined)
  assert.equal(opPublish.rpcUrl, undefined)
  assert.equal(opPublish.managedAccountFactoryAddress, undefined)
  assert.equal(opPublish.easContractAddress, op.easAddress)
  assert.equal(getPublishChainConfig(op, ` ${FACTORY} `).managedAccountFactoryAddress, FACTORY)

  // An RPC override on OP Sepolia reads the same data: same folder, rpcUrl passed, still no chain.
  const opRpc = resolveChainProfile(env({ CHAIN_RPC_URL: 'https://rpc.example/op' }))
  assert.equal(getSeedChainConfig(opRpc).filesDir, '.seed')
  assert.equal(getPublishChainConfig(opRpc, '').rpcUrl, 'https://rpc.example/op')
  assert.equal(getPublishChainConfig(opRpc, '').chain, undefined)

  // A fork that keeps OP Sepolia's id but has its own indexer gets its own folder.
  const fork = resolveChainProfile(
    env({ CHAIN_RPC_URL: 'http://127.0.0.1:8545', CHAIN_EAS_GRAPHQL_URL: 'http://127.0.0.1:4000/graphql' }),
  )
  assert.equal(getSeedChainConfig(fork).filesDir, '.seed-11155420')
  assert.equal(getSeedChainConfig(fork).eas.indexerUrl, 'http://127.0.0.1:4000/graphql')

  // Another chain: viem chain from the profile, factory required, no indexer means Seed's default.
  const other = resolveChainProfile(
    env({
      CHAIN_ID: '31337',
      CHAIN_NAME: 'Local',
      CHAIN_RPC_URL: 'http://127.0.0.1:8545',
      CHAIN_BUNDLER_URL: 'http://127.0.0.1:4337',
      CHAIN_EAS_GRAPHQL_URL: 'none',
    }),
  )
  assert.deepEqual(getSeedChainConfig(other), { eas: { chainId: 31337 }, filesDir: '.seed-31337' })
  assert.throws(() => getPublishChainConfig(other, ''), /VITE_THIRDWEB_ACCOUNT_FACTORY_ADDRESS/)
  const otherPublish = getPublishChainConfig(other, FACTORY)
  assert.equal(otherPublish.chain?.id, 31337)
  assert.deepEqual(otherPublish.chain?.rpcUrls.default.http, ['http://127.0.0.1:8545'])
  assert.equal(otherPublish.managedAccountFactoryAddress, FACTORY)
  assert.throws(
    () =>
      getPublishChainConfig(
        resolveChainProfile(env({ CHAIN_ID: '31337', CHAIN_PUBLIC_RPC_URL: 'none' })),
        FACTORY,
      ),
    /No RPC for chain 31337/,
  )
}

// Twin mode: CHAIN=twin + seed-protocol's .twin/twin.json → the same VITE_CHAIN* overrides any chain uses.
{
  const twin: TwinJson = {
    chainId: 31337,
    rpcUrl: 'http://127.0.0.1:8545',
    bundlerUrl: 'http://localhost:4337/',
    easGraphqlUrl: 'http://localhost:4000/graphql',
    contracts: {
      eas: '0x4200000000000000000000000000000000000021',
      schemaRegistry: '0x4200000000000000000000000000000000000020',
      managedAccountFactory: '0x76F47D88bfaf670F5208911181fCDC0E160cb16d',
      seedProtocolExecutor: '0x2C4a14226061eb934Ff0705905C55c5220b77390',
    },
  }

  assert.equal(isTwinRequested({ CHAIN: 'twin' }), true)
  assert.equal(isTwinRequested({ VITE_CHAIN: ' Twin ' }), true)
  assert.equal(isTwinRequested({ CHAIN: 'op-sepolia', VITE_CHAIN: 'twin' }), false)
  assert.equal(isTwinRequested({}), false)
  // thirdweb treats localhost as its own service in dev builds.
  assert.equal(loopback('http://localhost:4000/graphql'), 'http://127.0.0.1:4000/graphql')
  assert.equal(loopback('https://example.org/'), 'https://example.org')

  const vite = twinEnv(twin)
  assert.equal(vite.VITE_BILLING_ENABLED, '0')
  assert.equal(vite.VITE_BETA_GATE_ENABLED, '0')

  // TWIN_API=local keeps billing (and Feeds) on, but only against a local permapress-api.
  assert.equal(twinLocalApiOrigin({}), null)
  assert.equal(twinLocalApiOrigin({ TWIN_API: 'local' }), 'http://api.local.permapress.xyz')
  assert.equal(
    twinLocalApiOrigin({ TWIN_API: 'local', PERMAPRESS_API_ORIGIN: 'http://127.0.0.1:8000/' }),
    'http://127.0.0.1:8000',
  )
  assert.equal(
    twinLocalApiOrigin({ TWIN_API: 'local', VITE_BILLING_API_BASE_URL: 'https://api.local.permapress.xyz' }),
    'https://api.local.permapress.xyz',
  )
  assert.throws(
    () => twinLocalApiOrigin({ TWIN_API: 'local', PERMAPRESS_API_ORIGIN: 'https://api.permapress.xyz' }),
    /local permapress-api/,
  )
  assert.throws(
    () => twinLocalApiOrigin({ TWIN_API: 'local', VITE_BILLING_API_BASE_URL: 'https://api.permapress.xyz' }),
    /local permapress-api/,
  )
  assert.equal(twinEnv(twin, { localApi: true }).VITE_BILLING_ENABLED, '1')
  assert.equal(twinEnv(twin, { localApi: true }).VITE_BETA_GATE_ENABLED, '0')
  // The app reads `VITE_${key}`; resolve the profile exactly as it would.
  const profile = resolveChainProfile((key) => vite[`VITE_${key}`])
  assert.equal(profile.preset, 'twin')
  assert.equal(profile.id, 31337)
  assert.equal(profile.priced, false)
  assert.equal(profile.rpcUrl, 'http://127.0.0.1:8545')
  assert.equal(profile.bundlerUrl, 'http://127.0.0.1:4337')
  assert.equal(profile.explorer.attestation, null)
  assert.equal(explorerAttestationUrl(UID, profile), null)

  assert.deepEqual(getSeedChainConfig(profile), {
    eas: { chainId: 31337, indexerUrl: 'http://127.0.0.1:4000/graphql' },
    filesDir: '.seed-31337',
  })
  const publish = getPublishChainConfig(profile, vite.VITE_THIRDWEB_ACCOUNT_FACTORY_ADDRESS)
  assert.equal(publish.chain?.id, 31337)
  assert.equal(publish.rpcUrl, 'http://127.0.0.1:8545')
  assert.equal(publish.managedAccountFactoryAddress, twin.contracts.managedAccountFactory)
  assert.equal(vite.VITE_MODULAR_ACCOUNT_MODULE_CONTRACT, twin.contracts.seedProtocolExecutor)

  // The twin goes through the production config path; it must match Seed's own twin mapping.
  const seed = seedTwinConfig(twin)
  assert.equal(publish.chain?.id, seed.publish.chain?.id)
  assert.deepEqual(publish.chain?.rpcUrls, seed.publish.chain?.rpcUrls)
  assert.equal(publish.rpcUrl, seed.publish.rpcUrl)
  assert.equal(publish.easContractAddress, seed.publish.easContractAddress)
  assert.equal(publish.schemaRegistryAddress, seed.publish.schemaRegistryAddress)
  assert.equal(publish.managedAccountFactoryAddress, seed.publish.managedAccountFactoryAddress)
  assert.equal(vite.VITE_MODULAR_ACCOUNT_MODULE_CONTRACT, seed.publish.modularAccountModuleContract)
  // Seed keeps twin.json's URLs; ours are the same with localhost → 127.0.0.1.
  assert.deepEqual(publish.thirdweb, { ...seed.publish.thirdweb, bundlerUrl: loopback(twin.bundlerUrl) })
  assert.deepEqual(getSeedChainConfig(profile).eas, { ...seed.eas, indexerUrl: loopback(seed.eas.indexerUrl) })

  // OP Sepolia keeps Seed's thirdweb defaults; a chain without thirdweb's services needs a bundler.
  assert.equal(getPublishChainConfig(CHAIN_PRESETS['op-sepolia'], '').thirdweb, undefined)
  assert.throws(
    () => getPublishChainConfig(resolveChainProfile(env({ CHAIN: 'twin', CHAIN_RPC_URL: 'http://127.0.0.1:8545' })), '0xfac'),
    /CHAIN_BUNDLER_URL/,
  )

  // OP Sepolia stays priced; CHAIN_PRICED can turn any chain off.
  assert.equal(CHAIN_PRESETS['op-sepolia'].priced, true)
  assert.equal(resolveChainProfile(env({ CHAIN_PRICED: 'false' })).priced, false)
}

// A local chain is unpriced and has no thirdweb services, whatever its preset (Seed throws for
// hosted wallet modes there, so the profile must agree).
{
  assert.equal(isLocalChain(31337, null), true)
  assert.equal(isLocalChain(1337, 'https://rpc.example'), true)
  assert.equal(isLocalChain(11155420, 'http://localhost:8545'), true)
  assert.equal(isLocalChain(11155420, 'http://[::1]:8545'), true)
  assert.equal(isLocalChain(11155420, 'http://anvil.localhost:8545'), true)
  assert.equal(isLocalChain(11155420, 'https://sepolia.optimism.io'), false)
  assert.equal(isLocalChain(11155420, null), false)

  const op = resolveChainProfile(env({}))
  assert.equal(op.priced, true)
  assert.equal(op.thirdwebHosted, true)

  // A fork that keeps OP Sepolia's id, behind a loopback RPC.
  const fork = resolveChainProfile(env({ CHAIN_RPC_URL: 'http://127.0.0.1:8545' }))
  assert.equal(fork.id, 11155420)
  assert.equal(fork.priced, false)
  assert.equal(fork.thirdwebHosted, false)
  assert.throws(() => getPublishChainConfig(fork, ''), /CHAIN_BUNDLER_URL/)
  const forkBundled = resolveChainProfile(
    env({ CHAIN_RPC_URL: 'http://127.0.0.1:8545', CHAIN_BUNDLER_URL: 'http://127.0.0.1:4337' }),
  )
  assert.deepEqual(getPublishChainConfig(forkBundled, '').thirdweb, {
    bundlerUrl: 'http://127.0.0.1:4337',
    sponsorGas: false,
    modularWalletMode: 'EOA',
  })

  // An explicit flag still wins.
  assert.equal(
    resolveChainProfile(env({ CHAIN_RPC_URL: 'http://127.0.0.1:8545', CHAIN_PRICED: 'true' })).priced,
    true,
  )
}

console.log('chain profile: ok')
