/** A motion token from `@permapress/imprint/styles.css` (0165), in milliseconds. */
export function motionMs(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const n = parseFloat(raw)
  if (!Number.isFinite(n)) return 0
  return raw.endsWith('ms') ? n : raw.endsWith('s') ? n * 1000 : n
}
