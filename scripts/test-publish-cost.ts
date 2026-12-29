import assert from 'node:assert/strict'
import type { PublishCostEstimate } from '@seedprotocol/publish'
import {
  confirmAboutCostSentence,
  confirmCostSentence,
  confirmCoveredSentence,
  formatPublishCostUsd,
  formatUploadBytes,
  isCoveredLeg,
  isPublishCovered,
  networkUsd,
  publishCostAriaLabel,
  publishCostFactLabel,
  publishCostPanelFoot,
  publishCostPanelHeading,
  shouldShowPublishCost,
  snapshotPublishCost,
  youPayUsd,
} from '../packages/app/src/helpers/publishCost'
import {
  clearPublishCost,
  formatFrozenPublishCost,
  readPublishCost,
  rememberPublishCost,
} from '../packages/app/src/helpers/publishCostRunSnapshot'

function estimate(partial: {
  evmUsd: number
  evmPays: boolean
  arUsd: number
  arPays?: boolean
  bytes?: number
}): PublishCostEstimate {
  return {
    totalUsd: Math.round((partial.evmUsd + partial.arUsd) * 100) / 100,
    evm: {
      eth: '0',
      usd: partial.evmUsd,
      gas: 1n,
      userPays: partial.evmPays,
      testnet: false,
    },
    arweave: {
      ar: '0',
      usd: partial.arUsd,
      bytes: partial.bytes ?? 0,
      chargedBytes: partial.bytes ?? 0,
      uploadCount: 1,
      uploadTo: 'upload-api',
      freeBytes: 0,
      path: 'bundler',
      userPays: partial.arPays ?? true,
    },
    storage: { store: 'arweave', priced: true },
    prices: { ethUsd: 1, arUsd: 1, fetchedAt: 1 },
    upload: {
      uploadCount: 1,
      uploadBytes: partial.bytes ?? 0,
      largestUploadBytes: partial.bytes ?? 0,
      uploadSeconds: 0,
      uplinkBitsPerSecond: 0,
      memory: { peakBytes: 0, risk: 'low' },
      maxUploadBytes: Number.MAX_SAFE_INTEGER,
      confirmUploadAboveBytes: Number.MAX_SAFE_INTEGER,
      tooLarge: false,
      requiresConfirm: false,
    },
    work: {
      publishMode: 'patch',
      seedCount: 1,
      newSeedCount: 1,
      newVersionCount: 1,
      attestationCount: 1,
      uploadCount: 1,
      uploadBytes: partial.bytes ?? 0,
    },
    estimatedAt: 1,
  }
}

const shown = {
  hidden: false,
  showPublishPill: true,
  publishButtonBusy: false,
} as const

assert.equal(youPayUsd(estimate({ evmUsd: 0.04, evmPays: true, arUsd: 0.08 })), 0.12)
assert.equal(youPayUsd(estimate({ evmUsd: 0.04, evmPays: false, arUsd: 0.08 })), 0.08)
assert.equal(youPayUsd(estimate({ evmUsd: 0.04, evmPays: false, arUsd: 0, arPays: false })), 0)

assert.equal(networkUsd(estimate({ evmUsd: 0.04, evmPays: false, arUsd: 0.08 })), 0.12)
assert.equal(networkUsd(estimate({ evmUsd: 0.04, evmPays: false, arUsd: 0.08, arPays: false })), 0.12)

const bothCovered = estimate({ evmUsd: 0.04, evmPays: false, arUsd: 0.08, arPays: false })
const recordCovered = estimate({ evmUsd: 0.04, evmPays: false, arUsd: 0.08 })
const storageCovered = estimate({ evmUsd: 0.04, evmPays: true, arUsd: 0.08, arPays: false })
const zero = estimate({ evmUsd: 0, evmPays: true, arUsd: 0 })

assert.equal(isPublishCovered(bothCovered), true)
assert.equal(isPublishCovered(recordCovered), false)
assert.equal(isPublishCovered(zero), false)
assert.equal(isCoveredLeg(false, 0.04), true)
assert.equal(isCoveredLeg(false, 0), false)
assert.equal(isCoveredLeg(true, 0.04), false)

assert.equal(formatPublishCostUsd(0.1), '$0.10')
assert.equal(formatPublishCostUsd(0), '$0.00')
assert.equal(formatPublishCostUsd(1.2), '$1.20')
assert.equal(formatPublishCostUsd(0.01), '$0.01')
assert.equal(formatPublishCostUsd(0.009), '$0.009')
assert.equal(formatPublishCostUsd(0.00149), '$0.001')
assert.equal(formatPublishCostUsd(0.0004), '$0.0004')

const subCent = estimate({ evmUsd: 0, evmPays: true, arUsd: 0 })
subCent.evm.eth = '5.55138e-7'
subCent.prices.ethUsd = 2692.135
assert.ok(youPayUsd(subCent) > 0.001 && youPayUsd(subCent) < 0.002)
assert.equal(formatPublishCostUsd(youPayUsd(subCent)), '$0.001')
assert.equal(shouldShowPublishCost({ estimate: subCent, ...shown }), true)
assert.equal(publishCostFactLabel(subCent), '$0.001')
assert.equal(confirmCostSentence(subCent), 'About $0.001 to publish these.')

assert.equal(formatUploadBytes(0), '0 B')
assert.equal(formatUploadBytes(240 * 1024), '240 KB')
assert.equal(formatUploadBytes(1.8 * 1024 * 1024), '1.8 MB')

const quoted = estimate({ evmUsd: 0.04, evmPays: true, arUsd: 0.08 })
assert.equal(shouldShowPublishCost({ estimate: quoted, ...shown }), true)
assert.equal(shouldShowPublishCost({ estimate: quoted, ...shown, hidden: true }), false)
assert.equal(shouldShowPublishCost({ estimate: null, ...shown }), false)
assert.equal(shouldShowPublishCost({ estimate: quoted, ...shown, showPublishPill: false }), false)
assert.equal(shouldShowPublishCost({ estimate: quoted, ...shown, publishButtonBusy: true }), false)
assert.equal(shouldShowPublishCost({ estimate: bothCovered, ...shown }), true)
assert.equal(shouldShowPublishCost({ estimate: recordCovered, ...shown }), true)
assert.equal(shouldShowPublishCost({ estimate: zero, ...shown }), false)

assert.equal(publishCostFactLabel(quoted), '$0.12')
assert.equal(publishCostFactLabel(recordCovered), '$0.08')
assert.equal(publishCostFactLabel(bothCovered), 'Covered')
assert.equal(publishCostAriaLabel(quoted), 'About $0.12 to publish')
assert.equal(publishCostAriaLabel(bothCovered), 'Publish is covered')
assert.equal(publishCostPanelHeading(quoted), 'About $0.12')
assert.equal(publishCostPanelHeading(bothCovered), 'Covered')
assert.equal(
  publishCostPanelFoot({ estimate: quoted, isStale: false }),
  'Estimate. Markets move. This is what you pay to publish this snapshot.',
)
assert.equal(
  publishCostPanelFoot({ estimate: recordCovered, isStale: false }),
  'Estimate. Markets move. The record is covered.',
)
assert.equal(
  publishCostPanelFoot({ estimate: storageCovered, isStale: false }),
  'Estimate. Markets move. Storage is covered.',
)
assert.equal(
  publishCostPanelFoot({ estimate: bothCovered, isStale: false }),
  "You pay nothing for this snapshot. It costs about $0.12 at today's markets.",
)
assert.equal(
  publishCostPanelFoot({ estimate: bothCovered, isStale: true }),
  'Editing — updates when you pause.',
)

assert.equal(confirmAboutCostSentence(0.18), 'About $0.18 to publish these.')
assert.equal(
  confirmAboutCostSentence(0.21, 'snapshot'),
  'About $0.21 to publish a full snapshot.',
)
assert.equal(confirmCoveredSentence('these'), 'Covered. You pay nothing to publish these.')
assert.equal(confirmCoveredSentence('snapshot'), 'Covered. You pay nothing to publish this snapshot.')
assert.equal(confirmCostSentence(quoted), 'About $0.12 to publish these.')
assert.equal(confirmCostSentence(bothCovered, 'snapshot'), 'Covered. You pay nothing to publish this snapshot.')
assert.equal(confirmCostSentence(zero), null)
assert.equal(confirmCostSentence(null), null)

rememberPublishCost('seed-1', snapshotPublishCost(quoted))
assert.deepEqual(readPublishCost('seed-1'), { youPay: 0.12, networkUsd: 0.12 })
// The next run's quote replaces the last run's, even when there is none.
rememberPublishCost('seed-1', { youPay: 0, networkUsd: 0 })
assert.equal(readPublishCost('seed-1'), null)
rememberPublishCost('seed-1', snapshotPublishCost(quoted))
rememberPublishCost('seed-1', null)
assert.equal(readPublishCost('seed-1'), null)
rememberPublishCost('seed-1', snapshotPublishCost(bothCovered))
assert.deepEqual(readPublishCost('seed-1'), { youPay: 0, networkUsd: 0.12 })
assert.equal(formatFrozenPublishCost(readPublishCost('seed-1')!), 'Covered')
assert.equal(formatFrozenPublishCost({ youPay: 0.08, networkUsd: 0.12 }), '$0.08')
clearPublishCost('seed-1')
assert.equal(readPublishCost('seed-1'), null)

console.log('test-publish-cost: ok')
