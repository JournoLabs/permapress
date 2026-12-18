/**
 * The platforms' own black marks (0318), file name → bundled URL. Each file is the platform's
 * official asset, unchanged; the marks are their owners' trademarks (THIRD_PARTY_NOTICES.md).
 * Loaded only through `loadPlatformMarks`.
 */
const files = import.meta.glob<string>('../assets/platform-marks/*.{svg,png}', {
  query: '?url',
  import: 'default',
  eager: true,
})

export const PLATFORM_MARKS: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]),
)
