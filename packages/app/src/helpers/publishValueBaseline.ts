import { isSeedUid } from '@permapress/imprint'
import { normalizeMetadataValueForCompare } from '~/helpers/publishPendingPropertyValuesDiffer'

const STORAGE_PREFIX = 'permapress:publishBaseline:'

export type PublishValueBaseline = {
  versionUid: string
  values: Record<string, string>
}

function storageKey(seedKey: string): string {
  return `${STORAGE_PREFIX}${seedKey}`
}

export function readPublishValueBaseline(seedKey: string): PublishValueBaseline | null {
  if (typeof localStorage === 'undefined' || !seedKey) return null
  try {
    const raw = localStorage.getItem(storageKey(seedKey))
    if (!raw) return null
    const parsed = JSON.parse(raw) as PublishValueBaseline
    if (!parsed?.versionUid || typeof parsed.values !== 'object' || parsed.values == null) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function writePublishValueBaseline(seedKey: string, baseline: PublishValueBaseline): void {
  if (typeof localStorage === 'undefined' || !seedKey) return
  try {
    localStorage.setItem(storageKey(seedKey), JSON.stringify(baseline))
  } catch {
    // quota / private mode
  }
}

export function baselineFromPendingProperties(
  versionUid: string,
  pendingProperties: Array<{
    propertyName: string
    currentValue: string | null
  }>,
): PublishValueBaseline {
  const values: Record<string, string> = {}
  for (const p of pendingProperties) {
    values[p.propertyName] = normalizeMetadataValueForCompare(p.currentValue, p.propertyName)
  }
  return { versionUid, values }
}

/**
 * The baseline to count against, without saving it: the one saved for this version, else a snapshot
 * of the current pending values, taken as what the version was sealed with. Safe in render.
 */
export function publishValueBaselineFor(
  seedKey: string,
  versionUid: string | null,
  pendingProperties: Array<{ propertyName: string; currentValue: string | null }>,
): PublishValueBaseline | null {
  if (!seedKey || !isSeedUid(versionUid)) return null
  const existing = readPublishValueBaseline(seedKey)
  if (existing?.versionUid === versionUid) return existing
  return baselineFromPendingProperties(versionUid, pendingProperties)
}

/**
 * `publishValueBaselineFor`, saved when the published version uid has changed, so edits made after
 * this count. Writes localStorage: call it where the diff is read, never in render.
 */
export function ensurePublishValueBaseline(
  seedKey: string,
  versionUid: string | null,
  pendingProperties: Array<{ propertyName: string; currentValue: string | null }>,
): PublishValueBaseline | null {
  const baseline = publishValueBaselineFor(seedKey, versionUid, pendingProperties)
  if (baseline && readPublishValueBaseline(seedKey)?.versionUid !== baseline.versionUid) {
    writePublishValueBaseline(seedKey, baseline)
  }
  return baseline
}
