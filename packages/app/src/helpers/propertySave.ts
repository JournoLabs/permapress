import { requestPublishPendingDiffRefresh } from './requestPublishPendingDiffRefresh'

export type SavableProperty = {
  value: unknown
  setValue?: (value: unknown) => void
  save?: () => Promise<void>
}

/**
 * Shows `value` and saves it, resolving once the save has. `setValue` saves even when the value
 * is already in context (a property just created with it); without it, assigning is what starts
 * the save. A refused save rejects, and the SDK shows the property's current value again.
 */
export function setAndSave(property: SavableProperty, value: unknown): Promise<void> {
  if (typeof property.setValue === 'function') {
    property.setValue(value)
  } else {
    property.value = value
  }
  return typeof property.save === 'function' ? property.save() : Promise.resolve()
}

export type ClearableProperty = { clear: (options?: { retract?: boolean }) => Promise<void> }

/**
 * Remove (0214): Seed's `clear()` empties the property at once and resolves once the removal is
 * stored; a refused one rejects and the SDK shows the value again. The next Publish attests the
 * property's empty value (Seed ADR 0021), so the record's history keeps the old image and readers
 * of the current version see none. Never `retract`, which revokes the old attestations for good
 * and is 0033's separate verb.
 */
export async function clearProperty(property: ClearableProperty, seedLocalId?: string): Promise<void> {
  await property.clear()
  requestPublishPendingDiffRefresh(seedLocalId ? { seedLocalId } : undefined)
}

/**
 * The line under a field whose save was refused or failed (0159: inline, `role="alert"`, a
 * sentence starting *Couldn’t*). The SDK rolls the value back, so nothing was written.
 *
 * Matched by `name`, not `instanceof`, so the same code reads 0.7.7's errors and the next
 * release's: its write queue rejects with an `OutboxOpFailedError` carrying the original class in
 * `errorName`, and checks ownership again when a write applies, so a write queued before a wallet
 * change (or in another tab) can come back as an `OwnershipError`.
 */
export function formatSaveFailureMessage(error: unknown): string {
  switch (saveErrorName(error)) {
    case 'OwnershipError':
      return 'Couldn’t save that: the wallet you’re signed in with doesn’t own this. Nothing was saved.'
    case 'RelationTargetError':
      return 'Couldn’t save that: what it points to isn’t on this device any more. Nothing was saved.'
    case 'ItemPropertySaveValidationError':
    case 'MetadataValidationError':
      return 'Couldn’t save that: this field doesn’t take that value. Nothing was saved.'
    default:
      return 'Couldn’t save that. Nothing was saved.'
  }
}

/** Seed refused a relation that names a seed this device doesn't have. */
export function isRelationTargetError(error: unknown): boolean {
  return saveErrorName(error) === 'RelationTargetError'
}

function saveErrorName(error: unknown): string | undefined {
  if (error == null || typeof error !== 'object') return undefined
  const { name, errorName } = error as { name?: unknown; errorName?: unknown }
  if (name === 'OutboxOpFailedError' && typeof errorName === 'string') return errorName
  return typeof name === 'string' ? name : undefined
}
