import { normalizeRelationPropertyValue } from '@seedprotocol/arweave'

/**
 * A relation value as ids, read the way Seed reads one ref (`normalizeRelationPropertyValue`:
 * a ref object gives its local id, else its uid). Takes a single ref, an array, a JSON string
 * of either, or a comma list: old devices may still hold `String(array)` rows, and dropping
 * them would lose the relations they name. Order kept, duplicates kept.
 */
export function relationIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(relationIds)
  if (typeof value === 'string') {
    const t = value.trim()
    if (t.startsWith('[') || t.startsWith('{')) {
      try {
        return relationIds(JSON.parse(t) as unknown)
      } catch {
        /* fall through to the comma split */
      }
    }
    return t.split(',').flatMap((id) => normalizeRelationPropertyValue(id) ?? [])
  }
  const id = normalizeRelationPropertyValue(value)
  return id ? [id] : []
}
