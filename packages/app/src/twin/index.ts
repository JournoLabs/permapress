import { lazy } from 'react'

/**
 * Local twin mode (`CHAIN=twin`, see "Design: Permapress without a fixed chain"): everything the app does only
 * against seed-protocol's local twin lives in this folder.
 *
 * `TWIN` is a build-time constant. Vite replaces `import.meta.env.DEV` with `false` in a production
 * build, so every branch behind it, and every lazy import below, is dropped from production bundles.
 * Production code may only reach this folder through these exports.
 */
export const TWIN = import.meta.env.DEV && import.meta.env.VITE_CHAIN === 'twin'

/** Fixed strip naming the chain and where uploads go. */
export const TwinBanner = TWIN ? lazy(() => import('./TwinBanner')) : null

/** Sets balances on the twin: there is no paymaster, so accounts pay their own gas. */
export const TwinFundAccounts = TWIN ? lazy(() => import('./TwinFundAccounts')) : null

/** `initPublish` options. Seed refuses to enroll an account holding ETH, and twin accounts must. */
export const twinPublishConfig = TWIN ? { maxAutomationExposureWei: 100n * 10n ** 18n } : undefined

/** ConnectButton details: Buy, Send and Receive are thirdweb services that don't serve the twin. */
export const twinDetailsModal = TWIN
  ? { hideBuyFunds: true, hideSendFunds: true, hideReceiveFunds: true }
  : undefined
