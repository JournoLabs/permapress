import type { GetPublishPendingDiffResult, SeedPublishState } from '@seedprotocol/sdk'
import { hostAddress } from '@permapress/imprint'
import { isValidEasAttestationUid } from '~/helpers/easAttestationUrl'
import { publicHostOrigin } from '~/helpers/publicHost'

export type LivePage = {
  /** Null when the environment has no host: print `address`, link nothing (0182). */
  url: string | null
  /** Host and path when there is a host, else the path alone. */
  address: string
}

/**
 * A property as the last published version holds it (0182): while an edit is pending, the value
 * it replaces, so a pending slug or name never moves the link.
 */
export function publishedValue(
  pendingDiff: GetPublishPendingDiffResult,
  name: string,
  property: { value?: unknown } | undefined,
): string | null {
  const diff = pendingDiff.pendingProperties.find((p) => p.propertyName === name)
  if (diff?.pending) return diff.previousPublishedValue
  const v = property?.value
  return v == null ? null : String(v)
}

/** Published and not unpublished: the host has a page for it (revoked seeds are a 404, 0081). */
export function hasLivePage(
  seedUid: string | undefined,
  seedPublishState: SeedPublishState,
): seedUid is string {
  return !!seedUid && isValidEasAttestationUid(seedUid) && seedPublishState.revokedAt == null
}

/** The live page at a host path: a link when the environment has a host, else the path. */
export function livePageAt(path: string): LivePage {
  const url = publicHostOrigin ? `${publicHostOrigin}${path}` : null
  return { url, address: url ? hostAddress(url) : path }
}
