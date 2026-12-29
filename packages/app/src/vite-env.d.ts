/// <reference types="vite/client" />

declare module 'os-browserify/browser.js' {
  const os: {
    platform: () => string
    tmpdir: () => string
    constants?: { errno?: Record<string, number> }
  }
  export default os
}

declare module 'readable-stream' {
  export function pipeline(...args: unknown[]): void
  export function finished(...args: unknown[]): void
}

/** Set by the Electron preload; its presence is how the renderer knows it is on desktop. */
interface DesktopApi {
  /** The main process's `fetch-text`: GET the URL from Node, no CORS. */
  fetchText(url: string): Promise<string>
  /** The main process's `open-external-url`: http(s) only, in the system browser. */
  openExternal(url: string): Promise<void>
}

declare global {
  interface Window {
    desktop?: DesktopApi
    /** Set by Electron preload from `process.env` (packaged / shell env). */
    ENV?: {
      ARWEAVE_GATEWAY?: string
      ARWEAVE_HOST?: string
      THIRDWEB_CLIENT_ID?: string
      /** `http-gateway` | `hyper` | `hybrid` (shell / packaged env). */
      SEED_GATEWAY_TRANSPORT?: string
      /** Public host origin, or `none` (0182). Wins over `VITE_PUBLIC_HOST`. */
      PUBLIC_HOST?: string
    }
  }
}

interface ImportMetaEnv {
  /** Arweave host for Seed client. Desktop shell env `ARWEAVE_HOST` (preload `ENV`) wins over this. */
  /** The commit's version and sha (0260). The deploy sets both; unset in a local build. */
  readonly VITE_BUILD_VERSION?: string
  readonly VITE_BUILD_SHA?: string
  /** The installed Seed SDK's version, defined by the Vite config. */
  readonly SEED_SDK_VERSION: string
  readonly VITE_ARWEAVE_HOST?: string
  /**
   * Upload API override. Default: our gateway (web `/api/seed-gateway` proxy, desktop Hyper
   * sidecar). A seedprotocol.io value is ignored: uploads never go to Seed's hosted API.
   */
  readonly VITE_UPLOAD_API_BASE_URL?: string
  /**
   * Gateway transport: `http-gateway` (default) | `hyper` | `hybrid`.
   * Desktop shell env `SEED_GATEWAY_TRANSPORT` wins over this.
   */
  readonly VITE_SEED_GATEWAY_TRANSPORT?: string
  /**
   * Path B proxy base for the browser (relative or absolute).
   * Prefer absolute Traefik URL, e.g. `http://api.local.permapress.xyz/api/seed-gateway`
   * or `https://api.permapress.xyz/api/seed-gateway`. Relative `/api/seed-gateway` is
   * proxied by Vite to `PERMAPRESS_API_ORIGIN` (mount path kept).
   */
  readonly VITE_SEED_GATEWAY_PROXY_BASE_URL?: string
  /**
   * Optional Vite proxy target when `VITE_SEED_GATEWAY_PROXY_BASE_URL` is relative.
   * Defaults to `PERMAPRESS_API_ORIGIN`. Unused when the base URL is absolute.
   */
  readonly VITE_SEED_GATEWAY_PROXY_ORIGIN?: string
  /** Client ID of a thirdweb project, for sign-in and transactions. The app can't start without it. */
  readonly VITE_THIRDWEB_CLIENT_ID?: string
  /** Thirdweb account factory; required for smart-wallet address sync to the Seed client. */
  readonly VITE_THIRDWEB_ACCOUNT_FACTORY_ADDRESS?: string
  /** Shared modular module contract on the app chain; passed to `initPublish`. */
  readonly VITE_MODULAR_ACCOUNT_MODULE_CONTRACT?: string
  /**
   * When `"1"` / `"true"`, enable Premium billing UI (same-origin `/api/auth` + `/api/billing`).
   * Optional absolute `VITE_BILLING_API_BASE_URL` overrides the origin (desktop → app host).
   */
  readonly VITE_BILLING_ENABLED?: string
  /**
   * Optional billing API origin (no trailing slash). Empty or unset with `VITE_BILLING_ENABLED`
   * uses same-origin. Set to `https://app.permapress.xyz` for packaged desktop.
   */
  readonly VITE_BILLING_API_BASE_URL?: string
  /**
   * When `"1"` / `"true"`, gate the web SPA behind a private-beta invite code
   * (`/api/beta` → Django). Desktop ignores this. Default off.
   */
  readonly VITE_BETA_GATE_ENABLED?: string
  /**
   * Which environment this build is for, so `features.json` knows what's on (0291): `staging` from
   * the staging deploy, `production` from the promote script. Unset: see `~/helpers/features`.
   */
  readonly VITE_PERMAPRESS_ENV?: string
  /** Set by Vercel on its own builds (`preview` for a branch). Read only to find `preview` (0291). */
  readonly VITE_VERCEL_ENV?: string
  /**
   * Optional beta API origin (no trailing slash). Empty / unset = same-origin
   * (`/api/beta` via Vite or Vercel proxy).
   */
  readonly VITE_BETA_API_BASE_URL?: string
  /**
   * Marketing site origin for “Apply for the beta” on the invite gate.
   * Default `https://permapress.xyz`.
   */
  readonly VITE_MARKETING_ORIGIN?: string
  /**
   * Origin of the public host that renders published posts (`apps/reader`), for View page (0182).
   * `none` turns the link off. Unset: `https://permapress.xyz`, except on a local chain, where
   * there is no host. Desktop shell env `PUBLIC_HOST` wins over this.
   */
  readonly VITE_PUBLIC_HOST?: string
  /** Older name for `VITE_CHAIN_ATTESTATION_EXPLORER`; still read when that is unset. */
  readonly VITE_EAS_ATTESTATION_VIEW_BASE?: string
  /**
   * Chain profile ("Design: Permapress without a fixed chain"). `VITE_CHAIN` picks a preset (default
   * `op-sepolia`); the rest override one field. A URL set to `none` turns it off. Desktop shell
   * env `CHAIN*` (via preload `window.ENV`) wins over these.
   *
   * `twin` is seed-protocol's local twin, dev builds only: `CHAIN=twin` makes the Vite twin plugin
   * (`packages/vite-config/src/twin.ts`) fill every other key from `.twin/twin.json`.
   */
  readonly VITE_CHAIN?: string
  readonly VITE_CHAIN_ID?: string
  readonly VITE_CHAIN_NAME?: string
  readonly VITE_CHAIN_TESTNET?: string
  readonly VITE_CHAIN_CURRENCY_NAME?: string
  readonly VITE_CHAIN_CURRENCY_SYMBOL?: string
  /** JSON-RPC override. Unset: thirdweb's edge RPC for the chain id. */
  readonly VITE_CHAIN_RPC_URL?: string
  readonly VITE_CHAIN_PUBLIC_RPC_URL?: string
  readonly VITE_CHAIN_EAS_GRAPHQL_URL?: string
  readonly VITE_CHAIN_EAS_ADDRESS?: string
  readonly VITE_CHAIN_SCHEMA_REGISTRY_ADDRESS?: string
  readonly VITE_CHAIN_BUNDLER_URL?: string
  readonly VITE_CHAIN_PAYMASTER_URL?: string
  /** Twin mode only (set by the twin plugin): where the dev proxy sends `/api/seed-gateway`. */
  readonly VITE_TWIN_UPLOAD_PROXY_TARGET?: string
  /** `0` / `false`: the native currency has no market price, so no publish cost is shown. */
  readonly VITE_CHAIN_PRICED?: string
  /**
   * `0` / `false`: thirdweb hosts no paymaster or EIP-7702 service for the chain, so Seed's in-app
   * wallets use `VITE_CHAIN_BUNDLER_URL` unsponsored and accounts pay their own gas.
   */
  readonly VITE_CHAIN_THIRDWEB_HOSTED?: string
  /** Address explorer base (`${base}/${address}`), or `none`. */
  readonly VITE_CHAIN_ADDRESS_EXPLORER?: string
  /** Attestation explorer base (`${base}/${uid}`), or `none`: no seal link. */
  readonly VITE_CHAIN_ATTESTATION_EXPLORER?: string
  /**
   * LogRocket app ID for session replay. Set only on staging / Preview (e.g. `staging` branch)
   * in Vercel — leave unset in Production. Desktop ignores this.
   */
  readonly VITE_LOGROCKET_APP_ID?: string
  /**
   * `1` at build time compiles the portfolio profiler (`helpers/perfProfile.ts`, 0227) into a
   * production build; dev builds always have it. A staging build opts in by setting it. It is
   * still off until switched on with `?perf=1`. Unset, the build has none of the profiler.
   */
  readonly VITE_PERF_PROFILE?: string
}

export {}
