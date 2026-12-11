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

/** When the published version uid changes, snapshot current pending values as the sealed baseline. */
export function ensurePublishValueBaseline(
  seedKey: string,
  versionUid: string | null,
  pendingProperties: Array<{ propertyName: string; currentValue: string | null }>,
): PublishValueBaseline | null {
  if (!seedKey || !isSeedUid(versionUid)) return null
  const existing = readPublishValueBaseline(seedKey)
  if (existing?.versionUid === versionUid) return existing
  const next = baselineFromPendingProperties(versionUid, pendingProperties)
  writePublishValueBaseline(seedKey, next)
  return next
}
