/** The attested `earlierVersions` values (0258). A Post may also say `inherit`, or nothing. */
export type EarlierVersions = 'shown' | 'hidden'

const said = (data: Record<string, unknown> | null | undefined): EarlierVersions | null => {
  const value = data?.earlierVersions ?? data?.earlier_versions
  return value === 'shown' || value === 'hidden' ? value : null
}

/**
 * Whether this host links to and serves a post's earlier versions. The post's own word wins, then
 * its title's. With neither they are shown. It hides nothing from the record.
 */
export function earlierVersionsShown(
  post: Record<string, unknown>,
  publication?: Record<string, unknown> | null,
): boolean {
  return (said(post) ?? said(publication) ?? 'shown') === 'shown'
}

/** The attested `dates` values on a Portfolio (0278): what the head prints under the name. */
export const PORTFOLIO_DATES = ['both', 'published', 'none'] as const
export type PortfolioDates = (typeof PORTFOLIO_DATES)[number]

/** A portfolio's `dates`, read from its head. Absent or unknown is `both`. */
export function portfolioDates(portfolio: Record<string, unknown>): PortfolioDates {
  const value = portfolio.dates
  return PORTFOLIO_DATES.includes(value as PortfolioDates) ? (value as PortfolioDates) : 'both'
}
