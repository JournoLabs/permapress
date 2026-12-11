import { isValidEasAttestationUid as isValidEasAttestationUidSdk } from '@seedprotocol/sdk'
import { explorerAttestationUrl } from '@permapress/imprint'
import { appChainProfile } from '~/helpers/chain'

/**
 * True when `value` is a real EAS attestation uid: Seed's rule (`0x` and 64 hex, not `NULL` or the
 * zero uid), which imprint's `isSeedUid` shares.
 */
export function isValidEasAttestationUid(value: unknown): boolean {
  return typeof value === 'string' && isValidEasAttestationUidSdk(value)
}

/**
 * For patch vs full publish: true when `getSeedPublishState` reports an anchor, or when the
 * item/route carries a real EAS UID (avoids blocking patch while publish state is still loading;
 * rejects placeholders like literal `NULL` / zero-bytes).
 */
export function hasPublishedAnchorForPatch(options: {
  isPublishedDisplay: boolean
  itemOrRouteSeedUid: string | null | undefined
}): boolean {
  return options.isPublishedDisplay || isValidEasAttestationUid(options.itemOrRouteSeedUid)
}

/**
 * EAS Scan “view attestation” URL for a Seed root `seedUid` (EAS attestation UID, bytes32).
 *
 * Base comes from the app chain profile (`VITE_CHAIN_ATTESTATION_EXPLORER`, or the older
 * `VITE_EAS_ATTESTATION_VIEW_BASE`). Null when the chain has no attestation explorer.
 */
export function easAttestationViewUrl(seedUid: string | null | undefined): string | null {
  if (!seedUid || !isValidEasAttestationUid(seedUid)) return null
  return explorerAttestationUrl(seedUid.toLowerCase(), appChainProfile)
}
