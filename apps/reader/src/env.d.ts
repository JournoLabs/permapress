interface ImportMetaEnv {
  /** Content hash of the Imprint typesetting build (`theme-version.mjs`), set at build. */
  readonly THEME_VERSION: string
  /**
   * Chain profile preset (default `op-sepolia`). Per-field overrides follow the same names as
   * the app's `VITE_CHAIN_*` with a `PUBLIC_` prefix, e.g. `PUBLIC_CHAIN_ATTESTATION_EXPLORER`.
   */
  readonly PUBLIC_CHAIN?: string
  /**
   * Our gateway's HTTPS read base, e.g. `https://api.permapress.xyz/api/seed-gateway`. `/media/{tx}`
   * tries it before the public gateways (0239). Unset: public gateways only. Server-only.
   */
  readonly SEED_GATEWAY_READ_URL?: string
  /**
   * permapress-api's origin, e.g. `https://api.permapress.xyz`. `/@{handle}` asks it which page a
   * handle opens (0281). Unset: the origin of `SEED_GATEWAY_READ_URL`; neither: every handle is a
   * 404. Server-only.
   */
  readonly PERMAPRESS_API_URL?: string
  /**
   * Turns on `?profile=<token>` CPU profiles of a request (`lib/cpuProfile.ts`). Unset: off.
   * Server-only.
   */
  readonly SITE_PROFILE_TOKEN?: string
}

declare namespace App {
  interface Locals {
    /** `performance.now()` when the middleware received the request (`timeRequest`). */
    requestStart?: number
  }
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** A font inlined as a data URL by Vite (`src/lib/og/card.tsx`). */
declare module '*.ttf?inline' {
  const dataUrl: string
  export default dataUrl
}
