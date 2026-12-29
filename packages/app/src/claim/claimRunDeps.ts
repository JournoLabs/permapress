import { claimKeyFor, forgetClaimKey } from '~/claim/claimKeys'
import type { ClaimRunDeps } from '~/claim/claimRun'
import { attestClaimOnAsk, liveClaimer, readClaimLink } from '~/claim/standInClaims'
import { managedAddress } from '~/wallet/seedAccount'
import { feedMapCloseDeps } from '~/services/feedMapClose/feedMapCloseDeps'

export const claimRunDeps: ClaimRunDeps = {
  publishState: feedMapCloseDeps.publishState,
  retryPublish: feedMapCloseDeps.retryPublish,
  restoreGaveUp: feedMapCloseDeps.restoreGaveUp,
  publishRecord: feedMapCloseDeps.publishRecord,
  sleep: feedMapCloseDeps.sleep,
  myAddress: managedAddress,
  readLink: readClaimLink,
  liveClaimer,
  keyFor: claimKeyFor,
  forgetKey: forgetClaimKey,
  attest: attestClaimOnAsk,
}
