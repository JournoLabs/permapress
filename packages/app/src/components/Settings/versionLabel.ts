/** `1284 · 6da06ce`, or `Local` for a build no deploy stamped. */
export function formatDeployedVersion(
  version: string | null | undefined,
  sha: string | null | undefined,
): string {
  if (!version) return 'Local'
  return sha ? `${version} · ${sha.slice(0, 7)}` : version
}
