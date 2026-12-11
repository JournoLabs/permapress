/** Human-readable label for a model property name (camelCase → words). */
export function formatPropertyLabel(name: string): string {
  return name.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()).trim()
}
