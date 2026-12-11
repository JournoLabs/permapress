/** Minimal seed shape for path helpers — compatible with `@seedprotocol/query` SeedRecord. */
export type SeedRef = {
  seedUid: string
  data: Record<string, unknown>
}
