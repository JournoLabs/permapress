interface ImportMetaEnv {
  /** Content hash of the Imprint typesetting build (`theme-version.mjs`), set at build. */
  readonly THEME_VERSION: string
  /** The build's `READER_VERSION` and `READER_COMMIT`. Set in the Node build only (`own-server.mjs`). */
  readonly OWN_SERVER_BUILD?: { version: string; commit: string }
  /** The `SITE_*` settings a build read (`site-settings.mjs`). Unset in `astro dev` and tests. */
  readonly SITE_BUILD_ENV?: Record<string, string | undefined>
  /**
   * Chain profile preset (default `op-sepolia`). Per-field overrides follow the same names as
   * the app's `VITE_CHAIN_*` with a `PUBLIC_` prefix, e.g. `PUBLIC_CHAIN_ATTESTATION_EXPLORER`.
   */
  readonly PUBLIC_CHAIN?: string
}

/**
 * Server-only values. Read them from `process.env`: a build writes the value of any
 * `import.meta.env` name it finds into the function's files, secrets included.
 */
declare namespace NodeJS {
  interface ProcessEnv {
    /**
     * Our gateway's HTTPS read base, e.g. `https://api.permapress.xyz/api/seed-gateway`. `/media/{tx}`
     * tries it before the public gateways (0239). Unset: public gateways only. Server-only.
     */
    SEED_GATEWAY_READ_URL?: string
    /**
     * The same value as permapress-api's. This server's reads of our gateway then have their own limits
     * (0356). Unset: they share one visitor's. Server-only.
     */
    READER_GATEWAY_SECRET?: string
    /**
     * permapress-api's origin, e.g. `https://api.permapress.xyz`. `/@{handle}` asks it which page a
     * handle opens (0281). Unset: the origin of `SEED_GATEWAY_READ_URL`; neither: every handle is a
     * 404. Server-only.
     */
    PERMAPRESS_API_URL?: string
    /**
     * Turns on `?profile=<token>` CPU profiles of a request (`lib/cpuProfile.ts`). Unset: off.
     * Server-only.
     */
    SITE_PROFILE_TOKEN?: string
  }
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

/** The default icon, inlined as a data URL by Vite (`src/lib/branding.ts`). */
declare module '*.png?inline' {
  const dataUrl: string
  export default dataUrl
}

/** A font inlined as a data URL by Vite (`src/lib/og/card.tsx`). */
declare module '*.ttf?inline' {
  const dataUrl: string
  export default dataUrl
}
