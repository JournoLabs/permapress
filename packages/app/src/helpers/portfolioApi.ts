import { apiFetch } from '~/helpers/permapressApi'

/** `POST /api/portfolio/resolve` (permapress-api): what a link is and what we can keep of it (0197). */
export type PortfolioResolveResponse = {
  /** `unreadable`: paywalled, blocked, or no body to extract. `gone`: 404 or 410. */
  state: 'ok' | 'unreadable' | 'gone'
  /** `site`: a page to visit rather than read (0210); no html comes back for it. */
  kind: 'page' | 'site' | 'image' | 'video' | 'audio' | 'document'
  /** A site's name alone when `og:title` leads with `og:site_name` (0210). */
  title?: string
  /** `og:site_name`, else the host without `www.`. A site's is always its host (0210). */
  outlet?: string
  datePublished?: string
  /** The extracted article, for the saved copy. Pages only. */
  html?: string
  /** Media proxy path of the page's og:image (ten minutes), or a site's icon when it has none. */
  imageUrl?: string
  /** Set when `imageUrl` is a site's square icon (0210): its edge in pixels, as the page declared it. */
  iconSize?: number
  /** Media proxy path of a fetched image, audio or PDF; absent when over `maxFileBytes`. */
  fileUrl?: string
  fileBytes?: number
  contentType?: string
}

/** Signed in; no premium gate. Files over `maxFileBytes` come back by size only. */
export function resolvePortfolioUrl(
  token: string,
  url: string,
  maxFileBytes: number,
): Promise<PortfolioResolveResponse> {
  return apiFetch('/api/portfolio/resolve', { token, body: { url, maxFileBytes } })
}

/** Where a candidate image came from on the clip's page (0266). */
export type PortfolioImageSource =
  | 'og:image'
  | 'twitter:image'
  | 'json-ld'
  | 'manifest'
  | 'apple-touch-icon'
  | 'fluid-icon'
  | 'body'
  /** The host's home page, searched only when the page offered nothing. */
  | 'home-page'

export type PortfolioImageCandidate = {
  /** Media proxy path (ten minutes). */
  imageUrl: string
  source: PortfolioImageSource
  /** A site icon (manifest, apple-touch-icon, fluid-icon): square, drawn contained (0210). */
  icon: boolean
  /** As measured from the bytes. */
  width: number
  height: number
}

/** `POST /api/portfolio/images` (permapress-api): the images a clip's page offers, for *Change image* (0266). */
export type PortfolioImagesResponse = {
  state: 'ok' | 'unreadable' | 'gone'
  /** Previews, then icons, then images in the page body; at most eight. */
  candidates: PortfolioImageCandidate[]
  /** How many smaller images were left out. */
  skipped: number
}

/** Signed in; no premium gate. Images over `maxFileBytes` aren't offered. */
export function fetchPortfolioImages(
  token: string,
  url: string,
  maxFileBytes: number,
): Promise<PortfolioImagesResponse> {
  return apiFetch('/api/portfolio/images', { token, body: { url, maxFileBytes } })
}
