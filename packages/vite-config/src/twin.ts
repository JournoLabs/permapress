import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { resolveApiOrigins } from './apiOrigins.ts'
import { loadWorkspaceEnv } from './env.ts'

/**
 * Local twin mode (`CHAIN=twin`): point a dev build at seed-protocol's `bun run twin:up` — OP
 * Sepolia forked under chain id 31337, with a local bundler and EAS indexer. See
 * "Design: Permapress without a fixed chain", "Running against the twin".
 *
 * This file is the only place that reads `.twin/twin.json`. It turns it into the same `VITE_CHAIN*`
 * overrides any other chain uses, so the app has no twin-specific config path.
 */

/** Shape of seed-protocol's `.twin/twin.json` (the fields we read). */
export type TwinJson = {
  chainId: number
  rpcUrl: string
  bundlerUrl: string
  easGraphqlUrl: string
  contracts: {
    eas: string
    schemaRegistry: string
    managedAccountFactory: string
    seedProtocolExecutor: string
  }
}

/** The switch. `VITE_CHAIN=twin` works too, since that's what the app ends up reading. */
export function isTwinRequested(env: Record<string, string | undefined>): boolean {
  return (env.CHAIN ?? env.VITE_CHAIN)?.trim().toLowerCase() === 'twin'
}

export function defaultTwinJsonPath(workspaceRoot: string): string {
  return path.join(workspaceRoot, '../seed-protocol/.twin/twin.json')
}

/**
 * thirdweb treats a `localhost` URL as its own service in dev builds (it adds its headers and
 * thirdweb-only gas methods), so every local endpoint goes out as `127.0.0.1`.
 */
export function loopback(url: string): string {
  const u = new URL(url)
  if (u.hostname === 'localhost') u.hostname = '127.0.0.1'
  return u.toString().replace(/\/$/, '')
}

/** Hosts a twin build may send billing and Auto-publish calls to: this machine, or permapress-api's local Traefik. */
function isLocalApiHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h.endsWith('.localhost') ||
    /^[a-z0-9-]+\.local\.permapress\.xyz$/.test(h)
  )
}

/**
 * `TWIN_API=local` keeps billing (and so Auto-publish) on, against a local permapress-api, so Auto-publish
 * can be walked on the twin. Returns the origin billing calls will reach, or null when the switch is
 * off. Resolves the target with the dev proxy's `resolveApiOrigins`, and refuses anything that isn't
 * local: a twin wallet has no business with production billing.
 */
export function twinLocalApiOrigin(env: Record<string, string | undefined>): string | null {
  if (env.TWIN_API?.trim().toLowerCase() !== 'local') return null
  const billingBase = env.VITE_BILLING_API_BASE_URL?.trim() ?? ''
  const origin = /^https?:\/\//i.test(billingBase)
    ? billingBase.replace(/\/$/, '')
    : resolveApiOrigins(env).apiOrigin
  if (!isLocalApiHost(new URL(origin).hostname)) {
    throw new Error(
      `TWIN_API=local, but billing would go to ${origin}. Point PERMAPRESS_API_ORIGIN (or VITE_BILLING_API_BASE_URL) at a local permapress-api.`,
    )
  }
  return origin
}

/**
 * `VITE_*` values for the twin. Process env beats `.env` in Vite, so these win over anything a
 * developer has locally. Billing, the beta gate and the gasless deploy API are production services
 * with no twin counterpart, so they're off — except billing with `localApi` (`TWIN_API=local`),
 * where it goes to a local permapress-api.
 */
export function twinEnv(twin: TwinJson, options: { localApi?: boolean } = {}): Record<string, string> {
  return {
    VITE_CHAIN: 'twin',
    VITE_CHAIN_ID: String(twin.chainId),
    VITE_CHAIN_RPC_URL: loopback(twin.rpcUrl),
    VITE_CHAIN_PUBLIC_RPC_URL: loopback(twin.rpcUrl),
    VITE_CHAIN_EAS_GRAPHQL_URL: loopback(twin.easGraphqlUrl),
    VITE_CHAIN_EAS_ADDRESS: twin.contracts.eas,
    VITE_CHAIN_SCHEMA_REGISTRY_ADDRESS: twin.contracts.schemaRegistry,
    VITE_CHAIN_BUNDLER_URL: loopback(twin.bundlerUrl),
    VITE_CHAIN_ADDRESS_EXPLORER: 'none',
    VITE_CHAIN_ATTESTATION_EXPLORER: 'none',
    VITE_THIRDWEB_ACCOUNT_FACTORY_ADDRESS: twin.contracts.managedAccountFactory,
    VITE_MODULAR_ACCOUNT_MODULE_CONTRACT: twin.contracts.seedProtocolExecutor,
    VITE_BILLING_ENABLED: options.localApi ? '1' : '0',
    VITE_BETA_GATE_ENABLED: '0',
  }
}

export function readTwinJson(file: string): TwinJson {
  if (!fs.existsSync(file)) {
    throw new Error(
      `CHAIN=twin, but ${file} doesn't exist. Run \`bun run twin:up\` in seed-protocol, or set SEED_TWIN_JSON.`,
    )
  }
  const twin = JSON.parse(fs.readFileSync(file, 'utf8')) as TwinJson
  const missing = [
    ['chainId', twin.chainId],
    ['rpcUrl', twin.rpcUrl],
    ['bundlerUrl', twin.bundlerUrl],
    ['easGraphqlUrl', twin.easGraphqlUrl],
    ['contracts.managedAccountFactory', twin.contracts?.managedAccountFactory],
    ['contracts.seedProtocolExecutor', twin.contracts?.seedProtocolExecutor],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key)
  if (missing.length > 0) {
    throw new Error(`${file} is missing ${missing.join(', ')}. Re-run \`bun run twin:up\` in seed-protocol.`)
  }
  return twin
}

/**
 * Registers the Seed schemas the app needs that the twin lacks, with twin.json's first account
 * (scripts/ensure-chain-schemas.ts). `twin:up` forks OP Sepolia at a block from before
 * `licenseOffer` was registered there. In the background: a failure is logged, not fatal.
 */
function ensureTwinSchemas(workspaceRoot: string, twinJson: string): void {
  const child = spawn('bun', ['scripts/ensure-chain-schemas.ts', '--twin'], {
    cwd: workspaceRoot,
    env: { ...process.env, SEED_TWIN_JSON: twinJson },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  child.on('error', (error) => console.warn(`  [twin] couldn't check the twin's schemas: ${error.message}`))
  child.on('exit', (code) => {
    if (code) console.warn(`  [twin] ensure-chain-schemas exited ${code}; a Publish with a licence will fail.`)
  })
}

/** Reads twin.json before Vite loads env. Does nothing unless `CHAIN=twin`. */
export function twinPlugin(options: { workspaceRoot: string }): Plugin {
  let twinJson: string | null = null
  return {
    name: 'permapress:twin',
    enforce: 'pre',
    configureServer() {
      if (twinJson) ensureTwinSchemas(options.workspaceRoot, twinJson)
    },
    config(_config, { mode, command }) {
      const env = loadWorkspaceEnv(options.workspaceRoot, mode)
      if (!isTwinRequested(env)) return
      if (command === 'build' && mode === 'production') {
        throw new Error('CHAIN=twin is for dev builds only; refusing a production build.')
      }
      const file = env.SEED_TWIN_JSON?.trim() || defaultTwinJsonPath(options.workspaceRoot)
      const localApi = twinLocalApiOrigin(env)
      const values = twinEnv(readTwinJson(file), { localApi: Boolean(localApi) })
      twinJson = file
      // Where the dev proxy sends a relative `/api/seed-gateway`; the page only sees its own
      // origin, so the banner names where uploads actually go.
      values.VITE_TWIN_UPLOAD_PROXY_TARGET = resolveApiOrigins(env).seedGatewayProxyTarget
      Object.assign(process.env, values)
      console.info(
        `\n  [twin] chain ${values.VITE_CHAIN_ID} · rpc ${values.VITE_CHAIN_RPC_URL} · bundler ${values.VITE_CHAIN_BUNDLER_URL} · indexer ${values.VITE_CHAIN_EAS_GRAPHQL_URL}\n  [twin] billing + auto-publish ${localApi ?? 'off (TWIN_API=local to use a local permapress-api)'}\n  [twin] from ${file}\n`,
      )
    },
  }
}
