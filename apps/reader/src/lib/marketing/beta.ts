/** Platforms offered on the beta form — keep in sync with Baserow choices. */
export const BETA_PLATFORMS = [
  'Substack',
  'Ghost',
  'Wordpress',
  'Beehiiv',
  'Paragraph',
  'Medium',
  'Self-hosted or custom',
  'Somewhere else',
] as const

export const BETA_PLATFORM_SET: ReadonlySet<string> = new Set(BETA_PLATFORMS)
