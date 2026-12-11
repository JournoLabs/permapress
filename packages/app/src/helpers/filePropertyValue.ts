/**
 * Html and Image properties are file-backed: the metadata row points at a file in OPFS (or an
 * Arweave tx to download into it). Since Seed 0.7.13 a file that isn't found reads as undefined,
 * and `valueStatus` says whether it is still fetching. Values held without their property (a
 * preview, the copy page) only have this check.
 */
export type FilePropertyKind = 'html' | 'image'

/** Whether the value the UI reads is something it can actually render. */
export function isFilePropertyValueResolved(kind: FilePropertyKind, value: unknown): boolean {
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true
  if (typeof value !== 'string' || !value.trim()) return false
  if (kind === 'html') return value.includes('<')
  return /^(blob:|data:|https?:)/.test(value)
}
