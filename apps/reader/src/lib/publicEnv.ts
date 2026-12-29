/**
 * A public setting, by a name only known at runtime. In a file of its own: for a bare
 * `import.meta.env`, a build writes in every variable whose name is anywhere in the file.
 */
export function publicEnv(name: `PUBLIC_${string}`): string | undefined {
  return process.env[name] ?? (import.meta.env as Record<string, string | undefined>)[name]
}
