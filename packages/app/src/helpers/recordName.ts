/** The words a record is listed under: its display name, else its name, else `fallback`. */
export function recordName(
  row: { displayName?: string | null; name?: string | null },
  fallback: string,
): string {
  return row.displayName?.trim() || row.name?.trim() || fallback
}
