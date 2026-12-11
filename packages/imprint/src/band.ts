import { normalizeSeedUid } from './accent'
import {
  FRAME_H,
  FRAME_W,
  IDENTITY_DRAW,
  PORTFOLIO_DRAW,
  PUBLICATION_DRAW,
  fnv,
  makeNoise,
  mulberry,
  onPaper,
} from './bandStyles'

/**
 * The band behind a publication, identity or portfolio head when the seed has no `coverImage` —
 * decisions 0203, 0204 and 0212. The colour is the owner's accent and nothing else; any variation comes from the
 * normalised seed uid and the style. The host and the app both draw it from here, so one record
 * always draws one band per style. Changing how a style draws moves the theme version (0136).
 */

export const PUBLICATION_BANNER_STYLES = [
  'tint',
  'guilloche',
  'truchet',
  'penrose',
  'halftone',
  'voronoi',
  'lsystem',
] as const
export const IDENTITY_BANNER_STYLES = [
  'tint',
  'swirl',
  'contour',
  'ridgelines',
  'stipple',
  'stone',
  'packing',
] as const
export const PORTFOLIO_BANNER_STYLES = [
  'tint',
  'clippings',
  'patchwork',
  'hatching',
  'folio',
  'pastepaper',
  'cutouts',
] as const

export type BandKind = 'publication' | 'identity' | 'portfolio'
export type PublicationBannerStyle = (typeof PUBLICATION_BANNER_STYLES)[number]
export type IdentityBannerStyle = (typeof IDENTITY_BANNER_STYLES)[number]
export type PortfolioBannerStyle = (typeof PORTFOLIO_BANNER_STYLES)[number]
export type BannerStyle = PublicationBannerStyle | IdentityBannerStyle | PortfolioBannerStyle

const STYLES_BY_KIND: Record<BandKind, readonly BannerStyle[]> = {
  publication: PUBLICATION_BANNER_STYLES,
  identity: IDENTITY_BANNER_STYLES,
  portfolio: PORTFOLIO_BANNER_STYLES,
}

export const bannerStylesFor = (kind: BandKind): readonly BannerStyle[] => STYLES_BY_KIND[kind]

/** What manage calls each style (0204, 0212). */
export const BANNER_STYLE_NAMES: Record<BannerStyle, string> = {
  tint: 'Tint',
  guilloche: 'Guilloche',
  truchet: 'Multi-scale Truchet',
  penrose: 'Penrose',
  halftone: 'Halftone',
  voronoi: 'Voronoi',
  lsystem: 'L-system plants',
  swirl: 'Swirl',
  contour: 'Contour',
  ridgelines: 'Ridgelines',
  stipple: 'Stipple',
  stone: 'Stone',
  packing: 'Circle packing',
  clippings: 'Clippings',
  patchwork: 'Patchwork',
  hatching: 'Hatching',
  folio: 'Folio',
  pastepaper: 'Paste paper',
  cutouts: 'Cut-outs',
}

/** Absent, unknown, or a style of the other kind is `tint`. */
export const resolveBannerStyle = (kind: BandKind, value: unknown): BannerStyle =>
  typeof value === 'string' && (bannerStylesFor(kind) as readonly string[]).includes(value)
    ? (value as BannerStyle)
    : 'tint'

/** The `bannerStyle` sealed on a record's data, under either name a reader may give it. */
export const sealedBannerStyle = (data: Record<string, unknown>): unknown =>
  data.bannerStyle ?? data.banner_style

export type BandInput = {
  kind: BandKind
  seedUid: string | null | undefined
  /**
   * `resolveAccent(kind, ...)` or `seedAccent(kind, seed)`: the record's uid colour or sealed family (the
   * colour its mark draws). Never a free colour.
   */
  accent: string
  /** The sealed `bannerStyle`; absent, unknown or another kind's style draws `tint`. */
  bannerStyle?: unknown
  /**
   * Prefix for ids inside the SVG (the lower-edge gradient, Voronoi's cells). Must be unique per
   * band on the page; React callers pass `useId()`. Defaults to one built from the uid and style.
   */
  id?: string
  /**
   * Height of the frame the SVG is drawn on, 1200 wide. `FRAME_H` (160) for the page's band;
   * the share card draws its banner on 300 (0206). A taller frame shows more of the pattern at the
   * same scale.
   */
  frameHeight?: number
}

export type Band = {
  style: BannerStyle
  /** Inline CSS for the band element; keys match React's `CSSProperties`. */
  css: { backgroundColor: string }
  /**
   * Generative styles only: one `<svg>` on a 1200 × `frameHeight` frame that covers the band,
   * anchored left (`xMinYMid slice`). Place it absolutely over the band.
   */
  svg?: string
}

export const emptyBand = ({
  kind,
  seedUid,
  accent,
  bannerStyle,
  id,
  frameHeight = FRAME_H,
}: BandInput): Band => {
  const style = resolveBannerStyle(kind, bannerStyle)
  if (style === 'tint') return { style, css: { backgroundColor: onPaper(accent, 14) } }

  const uid = normalizeSeedUid(seedUid ?? '')
  const seed = fnv(uid + ':' + style)
  const ground = onPaper(accent, 7)
  const prefix = (id ?? `band-${uid.slice(0, 8)}-${style}`).replace(/[^A-Za-z0-9_-]/g, '')
  const draw = { ...PUBLICATION_DRAW, ...IDENTITY_DRAW, ...PORTFOLIO_DRAW }[style]
  const h = frameHeight
  const body = draw({ a: accent, r: mulberry(seed), n: makeNoise(seed), ground, id: prefix, h })
  const fade = `${prefix}f`
  // The calm lower edge: the lower half fades to the ground, so the mark overlaps a quiet surface.
  const calm =
    `<defs><linearGradient id="${fade}" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset=".5" style="stop-color:${ground};stop-opacity:0"/>` +
    `<stop offset="1" style="stop-color:${ground};stop-opacity:.92"/>` +
    `</linearGradient></defs><rect width="${FRAME_W}" height="${frameHeight}" fill="url(#${fade})"/>`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME_W} ${frameHeight}" preserveAspectRatio="xMinYMid slice" width="100%" height="100%" aria-hidden="true" focusable="false">` +
    `<rect width="${FRAME_W}" height="${frameHeight}" style="fill:${ground}"/>${body}${calm}</svg>`
  return { style, css: { backgroundColor: ground }, svg }
}
