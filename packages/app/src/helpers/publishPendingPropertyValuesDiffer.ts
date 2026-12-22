/**
 * `getPublishPendingDiff` lists properties whose **newest** metadata row has no EAS uid. That row can
 * still hold the same value as the last attested row (e.g. re-save / duplicate head row). For UI
 * markers, normalize metadata shapes (JSON layers, newlines, image ref objects) before comparing.
 */
import { normalizeRelationPropertyValue } from '@seedprotocol/arweave'
import { relationIds } from '~/helpers/relationIds'

/**
 * Relation id lists compared as sets: their order means nothing (createPublication seeds empty `[]`).
 * Each under its schema key and the SDK's storage name (`authors` → `authorIdentityIds`), which is
 * what `getPublishPendingDiff` reports. `links` stays so a portfolio made before 0205 doesn't count
 * its empty list as a change.
 */
const JSON_ID_LIST_PROPERTIES = new Set([
  'authors',
  'authorIdentityIds',
  'admins',
  'adminIdentityIds',
  'staff',
  'staffIdentityIds',
  'links',
  'linkLinkIds',
])

/** Relation id lists compared in order: a reorder is a change (0205). */
const ORDERED_JSON_ID_LIST_PROPERTIES = new Set([
  'sections',
  'sectionPortfolioSectionIds',
  'clips',
  'clipPortfolioClipIds',
  'featured',
  'featuredPortfolioClipIds',
])

const TEXT_PROPERTIES = new Set(['title', 'summary'])

const IMAGE_REF_PROPERTIES = new Set([
  'featureImage',
  'avatarImage',
  'logo',
  'coverImage',
])

function trimOrEmpty(v: string | null): string {
  if (v == null || v === '') return ''
  const t = v.trim()
  return t === '' ? '' : t
}

/**
 * Unwrap JSON-encoded strings (possibly multiple layers) and stringify structured JSON for compare.
 */
function parseJsonToComparableString(raw: string | null): string {
  const t = trimOrEmpty(raw)
  if (t === '') return ''

  try {
    const v = JSON.parse(t)
    if (typeof v === 'string') {
      const inner = v.trim()
      if (inner === '') return ''
      try {
        return parseJsonToComparableString(inner)
      } catch {
        return inner
      }
    }
    if (typeof v === 'number' || typeof v === 'boolean') return JSON.stringify(v)
    if (Array.isArray(v)) return JSON.stringify(v)
    if (v != null && typeof v === 'object') return JSON.stringify(v)
    return JSON.stringify(v)
  } catch {
    return t
  }
}

function normalizeTextField(raw: string | null): string {
  const s = parseJsonToComparableString(raw)
  return s
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .normalize('NFKC')
}

function canonicalizeImageRefMetadata(raw: string | null): string {
  const t = trimOrEmpty(raw)
  if (t === '') return ''

  try {
    const v = JSON.parse(t) as Record<string, unknown>
    const n = normalizeRelationPropertyValue(v)
    if (n) return n
    const tx =
      typeof v.storageTransactionId === 'string'
        ? v.storageTransactionId.trim()
        : typeof v.transactionId === 'string'
          ? v.transactionId.trim()
          : typeof v.txId === 'string'
            ? v.txId.trim()
            : ''
    if (tx) return tx
    const href =
      typeof v.url === 'string'
        ? v.url.trim()
        : typeof v.href === 'string'
          ? v.href.trim()
          : ''
    if (href) return href
  } catch {
    // plain string (seed id, Arweave tx, URL, …)
  }

  return normalizeRelationPropertyValue(t) ?? t
}

/**
 * Relation id lists, read by `relationIds` (JSON arrays, comma lists, or a single id).
 * Duplicates drop; `ordered` keeps first-seen order, otherwise the ids are sorted.
 */
function canonicalizeIdList(raw: string | null, ordered: boolean): string {
  const t = trimOrEmpty(raw)
  if (t === '' || t === 'null') return ''
  const unique = [...new Set(relationIds(t))]
  if (!ordered) unique.sort()
  return unique.length === 0 ? '' : JSON.stringify(unique)
}

export function normalizeMetadataValueForCompare(
  raw: string | null,
  propertyName?: string,
): string {
  const pn = propertyName ?? ''
  if (JSON_ID_LIST_PROPERTIES.has(pn)) return canonicalizeIdList(raw, false)
  if (ORDERED_JSON_ID_LIST_PROPERTIES.has(pn)) return canonicalizeIdList(raw, true)
  if (IMAGE_REF_PROPERTIES.has(pn)) {
    return canonicalizeImageRefMetadata(raw)
  }
  if (TEXT_PROPERTIES.has(pn)) {
    return normalizeTextField(raw)
  }
  return parseJsonToComparableString(raw)
}

export function publishPendingPropertyValuesDiffer(
  current: string | null,
  previous: string | null,
  propertyName?: string,
): boolean {
  return (
    normalizeMetadataValueForCompare(current, propertyName) !==
    normalizeMetadataValueForCompare(previous, propertyName)
  )
}

/**
 * Count pending rows whose current value differs from last attested.
 * When the SDK never wrote a property uid, `previousPublishedValue` is null — use
 * `baselineValues` (snapshotted at the last published version) instead of treating
 * every non-empty field as a change.
 */
export function countPendingPublishValueChanges(
  pendingProperties: Array<{
    propertyName: string
    currentValue: string | null
    previousPublishedValue: string | null
  }>,
  baselineValues?: Record<string, string>,
): number {
  return pendingPublishValueChangeNames(pendingProperties, baselineValues).length
}

/** The properties `countPendingPublishValueChanges` counts, by name. */
export function pendingPublishValueChangeNames(
  pendingProperties: Array<{
    propertyName: string
    currentValue: string | null
    previousPublishedValue: string | null
  }>,
  baselineValues?: Record<string, string>,
): string[] {
  return pendingProperties.filter((p) => {
    if (p.previousPublishedValue != null) {
      return publishPendingPropertyValuesDiffer(
        p.currentValue,
        p.previousPublishedValue,
        p.propertyName,
      )
    }
    if (baselineValues && Object.prototype.hasOwnProperty.call(baselineValues, p.propertyName)) {
      return (
        normalizeMetadataValueForCompare(p.currentValue, p.propertyName) !==
        baselineValues[p.propertyName]
      )
    }
    return publishPendingPropertyValuesDiffer(p.currentValue, null, p.propertyName)
  }).map((p) => p.propertyName)
}
