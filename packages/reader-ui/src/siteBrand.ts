/** A site under a name of its own: what the header and footer print in PermaPress's place. */
export type SiteBrand = {
  name: string
  /** `/network`, or `/` on a site that shows listed titles. */
  homeHref: string
  logoUrl: string | null
  /** Print the Network, Publications, Posts and Identities links. */
  directories: boolean
  /** Print *Built with PermaPress*. */
  credit: boolean
}

let brand: SiteBrand | null = null

/**
 * Null is PermaPress, the default. Module-level, like `configureMediaRoute`: a process serves one
 * site.
 */
export function configureSiteBrand(next: SiteBrand | null): void {
  brand = next
}

export function siteBrand(): SiteBrand | null {
  return brand
}
