/*
 * Reads the publish machine snapshot Seed saves on each publish row (`persistedSnapshot`). The one
 * place the app parses it, so a change to how Seed saves it is made here.
 */

function parse(persistedSnapshot: string | null | undefined): { value?: unknown; context?: unknown } | undefined {
  if (persistedSnapshot == null || persistedSnapshot.trim() === '') return undefined
  try {
    const parsed = JSON.parse(persistedSnapshot) as unknown
    return typeof parsed === 'object' && parsed != null ? parsed : undefined
  } catch {
    return undefined
  }
}

/** The publish machine's state, or undefined when the snapshot is missing, unreadable or nested. */
export function publishStateValue(persistedSnapshot: string | null | undefined): string | undefined {
  const value = parse(persistedSnapshot)?.value
  return typeof value === 'string' ? value : undefined
}

/** The publish machine's context, or undefined when the snapshot is missing or unreadable. */
export function publishStateContext(
  persistedSnapshot: string | null | undefined,
): Record<string, unknown> | undefined {
  const context = parse(persistedSnapshot)?.context
  return typeof context === 'object' && context != null ? (context as Record<string, unknown>) : undefined
}
