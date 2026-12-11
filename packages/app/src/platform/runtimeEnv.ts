/**
 * True when running inside the Electron renderer (preload exposes `window.desktop`).
 */
export function isDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.desktop)
}

/**
 * One runtime config value. Electron's `window.ENV[key]` (the shell env on desktop, so a packaged
 * build can be pointed elsewhere) wins over the build's `VITE_${key}`. Blank counts as unset.
 */
export function readRuntimeEnv(key: string): string | undefined {
  const fromWindow =
    typeof window !== 'undefined'
      ? (window.ENV as Record<string, string | undefined> | undefined)?.[key]?.trim()
      : undefined
  if (fromWindow) return fromWindow
  return (import.meta.env as Record<string, string | undefined>)[`VITE_${key}`]?.trim() || undefined
}
