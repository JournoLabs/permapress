import type { PublishCostEstimate } from '@seedprotocol/publish'

type PublishWork = PublishCostEstimate['work']
export type UploadEstimate = NonNullable<PublishCostEstimate['upload']>

export const HIDE_PUBLISH_ESTIMATE_KEY = 'permapress:hide-publish-estimate'

export type PublishCostSnapshot = {
  youPay: number
  networkUsd: number
}

const MAX_COST_DECIMALS = 6

/**
 * The work of several runs as one estimate's work: a portfolio's Publish runs its edited
 * published children first (0205). An estimate of it counts one transaction; add the other runs'
 * with `withExtraTransactions`.
 */
export function mergePublishWork(first: PublishWork, rest: readonly PublishWork[]): PublishWork {
  const all = [first, ...rest]
  // `uploadSizes` is newer than @seedprotocol/publish 0.7.4's type; read it where the build has it.
  const sizesOf = (w: PublishWork) => (w as { uploadSizes?: number[] }).uploadSizes
  const sizes = all.every((w) => sizesOf(w) != null) ? all.flatMap((w) => sizesOf(w)!) : undefined
  const unpublished = all.flatMap((w) => w.unpublishedRelatedItems ?? [])
  const sum = (key: 'seedCount' | 'newSeedCount' | 'newVersionCount' | 'attestationCount' | 'uploadCount' | 'uploadBytes') =>
    all.reduce((total, w) => total + w[key], 0)
  return {
    publishMode: first.publishMode,
    seedCount: sum('seedCount'),
    newSeedCount: sum('newSeedCount'),
    newVersionCount: sum('newVersionCount'),
    attestationCount: sum('attestationCount'),
    uploadCount: sum('uploadCount'),
    uploadBytes: sum('uploadBytes'),
    ...(sizes ? { uploadSizes: sizes } : {}),
    ...(unpublished.length ? { unpublishedRelatedItems: unpublished } : {}),
  }
}

/** Seed `combinePublishCostEstimate` stores cents; recover the true USD from unit × price. */
function reconstructLegUsd(unit: string, priceUsd: number, roundedUsd: number): number {
  const qty = Number(unit)
  if (Number.isFinite(qty) && qty > 0 && Number.isFinite(priceUsd) && priceUsd > 0) {
    return qty * priceUsd
  }
  return Number.isFinite(roundedUsd) ? roundedUsd : 0
}

export function evmUsd(estimate: PublishCostEstimate): number {
  return reconstructLegUsd(estimate.evm.eth, estimate.prices.ethUsd, estimate.evm.usd)
}

/** Zero when the estimate has no Arweave leg: Seed 0.8.4 leaves it out for a store that doesn't use the upload API. */
export function arweaveUsd(estimate: PublishCostEstimate): number {
  if (!estimate.arweave) return 0
  return reconstructLegUsd(estimate.arweave.ar, estimate.prices.arUsd, estimate.arweave.usd)
}

export function youPayUsd(estimate: PublishCostEstimate): number {
  const evm = estimate.evm.userPays ? evmUsd(estimate) : 0
  const arweave = estimate.arweave?.userPays ? arweaveUsd(estimate) : 0
  return evm + arweave
}

export function networkUsd(estimate: PublishCostEstimate): number {
  return evmUsd(estimate) + arweaveUsd(estimate)
}

/** True when formatting would show a non-zero dollar amount (0131). */
export function isVisiblePublishCostUsd(n: number): boolean {
  if (!Number.isFinite(n) || n <= 0) return false
  if (n >= 0.01) return true
  for (let d = 3; d <= MAX_COST_DECIMALS; d++) {
    if (Math.round(n * 10 ** d) > 0) return true
  }
  return false
}

export function isPublishCovered(estimate: PublishCostEstimate): boolean {
  return youPayUsd(estimate) === 0 && isVisiblePublishCostUsd(networkUsd(estimate))
}

export function snapshotPublishCost(estimate: PublishCostEstimate): PublishCostSnapshot {
  return { youPay: youPayUsd(estimate), networkUsd: networkUsd(estimate) }
}

export function isCoveredLeg(userPays: boolean, usd: number): boolean {
  return !userPays && usd > 0
}

export function formatPublishCostUsd(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '$0.00'
  if (n >= 0.01) return `$${n.toFixed(2)}`
  for (let d = 3; d <= MAX_COST_DECIMALS; d++) {
    const rounded = Math.round(n * 10 ** d) / 10 ** d
    if (rounded > 0) return `$${rounded.toFixed(d)}`
  }
  return '$0.00'
}

export function formatUploadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  const kb = bytes / 1024
  if (kb < 1024) {
    const rounded = kb >= 10 ? Math.round(kb) : Math.round(kb * 10) / 10
    return `${rounded} KB`
  }
  const mb = kb / 1024
  const rounded = mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10
  return `${rounded} MB`
}

/** What a Publish's uploads ask of the author: nothing, a yes, or to send less. */
export function publishUploadGate(
  upload: UploadEstimate | undefined,
  /** Items run first are separate publishes, so Seed's limit doesn't apply to their sum. */
  publishesSeparately = false,
): 'none' | 'confirm' | 'too_large' {
  if (!upload) return 'none'
  if (upload.tooLarge && !publishesSeparately) return 'too_large'
  return upload.requiresConfirm || upload.tooLarge ? 'confirm' : 'none'
}

/** The upload's size and time, as Seed estimates them at its assumed uplink. */
export function uploadConfirmSentence(upload: UploadEstimate): string {
  const seconds = Math.max(1, Math.round(upload.uploadSeconds))
  const time =
    seconds < 90 ? `${seconds} seconds` : `${Math.round(seconds / 60)} minutes`
  const mbit = Math.round(upload.uplinkBitsPerSecond / 1_000_000)
  return `This Publish uploads ${formatUploadBytes(upload.uploadBytes)}, about ${time} at ${mbit} Mbit/s. This page may be slow while it runs.`
}

export function uploadTooLargeSentence(upload: UploadEstimate): string {
  return `This Publish would upload ${formatUploadBytes(upload.uploadBytes)}. One Publish can upload up to ${formatUploadBytes(upload.maxUploadBytes)}, so remove or shrink some files and try again.`
}

export function shouldShowPublishCost(input: {
  estimate: PublishCostEstimate | null
  hidden: boolean
  showPublishPill: boolean
  publishButtonBusy: boolean
}): boolean {
  if (input.hidden || !input.showPublishPill || input.publishButtonBusy) return false
  if (!input.estimate) return false
  return (
    isVisiblePublishCostUsd(youPayUsd(input.estimate)) || isPublishCovered(input.estimate)
  )
}

export function publishCostFactLabel(estimate: PublishCostEstimate): string {
  return isPublishCovered(estimate) ? 'Covered' : formatPublishCostUsd(youPayUsd(estimate))
}

export function publishCostAriaLabel(estimate: PublishCostEstimate): string {
  return isPublishCovered(estimate)
    ? 'Publish is covered'
    : `About ${formatPublishCostUsd(youPayUsd(estimate))} to publish`
}

export function publishCostPanelHeading(estimate: PublishCostEstimate): string {
  return isPublishCovered(estimate)
    ? 'Covered'
    : `About ${formatPublishCostUsd(youPayUsd(estimate))}`
}

/** Says which leg is covered, never who covers it (0353). */
export function publishCostPanelFoot(input: {
  estimate: PublishCostEstimate
  isStale: boolean
}): string {
  if (input.isStale) return 'Editing — updates when you pause.'
  const evmPays = input.estimate.evm.userPays
  const arPays = input.estimate.arweave?.userPays ?? false
  const net = networkUsd(input.estimate)
  if (!evmPays && !arPays && net > 0) {
    return `You pay nothing for this snapshot. It costs about ${formatPublishCostUsd(net)} at today's markets.`
  }
  if (!evmPays && arPays) {
    return 'Estimate. Markets move. The record is covered.'
  }
  if (evmPays && !arPays) {
    return 'Estimate. Markets move. Storage is covered.'
  }
  return 'Estimate. Markets move. This is what you pay to publish this snapshot.'
}

export function readHidePublishEstimate(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(HIDE_PUBLISH_ESTIMATE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeHidePublishEstimate(hidden: boolean): void {
  if (typeof localStorage === 'undefined') return
  try {
    if (hidden) localStorage.setItem(HIDE_PUBLISH_ESTIMATE_KEY, '1')
    else localStorage.removeItem(HIDE_PUBLISH_ESTIMATE_KEY)
  } catch {
    /* ignore quota / private mode */
  }
}

export function confirmAboutCostSentence(
  youPay: number,
  kind: 'these' | 'snapshot' = 'these',
): string {
  const amount = formatPublishCostUsd(youPay)
  return kind === 'snapshot'
    ? `About ${amount} to publish a full snapshot.`
    : `About ${amount} to publish these.`
}

export function confirmCoveredSentence(kind: 'these' | 'snapshot' = 'these'): string {
  return kind === 'snapshot'
    ? 'Covered. You pay nothing to publish this snapshot.'
    : 'Covered. You pay nothing to publish these.'
}

export function confirmCostSentence(
  estimate: PublishCostEstimate | null | undefined,
  kind: 'these' | 'snapshot' = 'these',
): string | null {
  if (!estimate) return null
  const youPay = youPayUsd(estimate)
  if (isVisiblePublishCostUsd(youPay)) return confirmAboutCostSentence(youPay, kind)
  if (isPublishCovered(estimate)) return confirmCoveredSentence(kind)
  return null
}
