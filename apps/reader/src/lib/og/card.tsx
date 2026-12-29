import type React from 'react'
import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'
import {
  portfolioName,
  emptyBand,
  identityBio,
  identityName,
  identityPath,
  initials,
  markLetter,
  identityAvatarUrl,
  identityCoverUrl,
  mediaUrl,
  portfolioPath,
  publicationCoverUrl,
  publicationHostAddress,
  publicationName,
  seedAccent,
  sealedBannerStyle,
  sealedCoverFocal,
  coverFocalStyle,
  parseCoverFocal,
  stringField,
  TOKEN_HEX,
  type BandKind,
  type SeedRef,
} from '@permapress/imprint'
import geistRegular from './fonts/Geist-Regular.ttf?inline'
import geistBold from './fonts/Geist-Bold.ttf?inline'
import geistBlack from './fonts/Geist-Black.ttf?inline'
import geistMonoRegular from './fonts/GeistMono-Regular.ttf?inline'
import { mediaRouteTx, resolveMedia } from '../mediaGateways'
import { cardMayRender, siteBranding, svgRoot, type BrandingFile } from '../branding'
import { siteConfig } from '../siteConfig'
import type { SiteSettings } from '../../../site-settings.mjs'

/**
 * The share card for a publication, identity or portfolio head (0206, 0307): 1200 × 630, the head as the page
 * draws it, recomposed for the shape. No seal: nobody can check a record from an image on another
 * site. No numbers: no post count, no member faces.
 *
 * A site under its own name has its logo or name where PermaPress's is, and a default card of the
 * same for pages with no card of their own.
 */

export const CARD_W = 1200
export const CARD_H = 630
const BANNER_H = 300

// The card is a PNG, so it can't read the token variables.
const { paper: PAPER, wash: WASH, ink: INK, 'ink-2': INK_2, 'ink-3': INK_3 } = TOKEN_HEX

// Static Geist cuts, decompressed from the app's woff2 files: Satori reads neither woff2 nor
// variable fonts. Inlined so they ship inside the function.
const fontData = (dataUrl: string): ArrayBuffer => {
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
}
const FONTS = [
  { name: 'Geist', data: fontData(geistRegular), weight: 400 as const, style: 'normal' as const },
  { name: 'Geist', data: fontData(geistBold), weight: 700 as const, style: 'normal' as const },
  { name: 'Geist', data: fontData(geistBlack), weight: 800 as const, style: 'normal' as const },
  { name: 'Geist Mono', data: fontData(geistMonoRegular), weight: 400 as const, style: 'normal' as const },
]

type Rgb = [number, number, number]

const hslToRgb = (h: number, s: number, l: number): Rgb => {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

/** `#rrggbb`, `#rgb` or `hsl(h s% l%)`, the forms the accents come in. */
const parseColour = (c: string): Rgb => {
  const hsl = c.match(/^hsl\(\s*([\d.]+)[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*\)$/i)
  if (hsl) return hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100)
  let hex = c.trim().replace('#', '')
  if (hex.length === 3) hex = [...hex].map((d) => d + d).join('')
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
}

const toHex = ([r, g, b]: Rgb) =>
  '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

/** `color-mix(in srgb, accent pct%, paper)`, worked out, since the PNG renderer can't. */
const onPaper = (accent: string, pct: number) => {
  const a = parseColour(accent)
  const p = parseColour(PAPER)
  return toHex(a.map((v, i) => (v * pct + p[i] * (100 - pct)) / 100) as Rgb)
}

/** The band on the 1200 × 300 frame, with its paper mixes resolved. */
const bandBanner = (kind: BandKind, seedUid: string, accent: string, bannerStyle: unknown) => {
  const band = emptyBand({ kind, seedUid, accent, bannerStyle, id: 'og', frameHeight: BANNER_H })
  const resolve = (s: string) =>
    s.replace(/color-mix\(in srgb, (#[0-9a-f]{3,6}) (\d+)%, var\(--paper\)\)/gi, (_, a, pct) =>
      onPaper(a, Number(pct)),
    )
  return {
    background: resolve(band.css.backgroundColor),
    svg: band.svg ? resolve(band.svg) : null,
  }
}

/** The formats the card reads, by their first bytes: servers don't always send a type. */
const sniffImage = (b: Uint8Array): string | null => {
  const at = (i: number, ...bytes: number[]) => bytes.every((v, k) => b[i + k] === v)
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'image/gif'
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  return null
}

/**
 * An image for the card, as a data URL. `missing` when it loaded but isn't an image the card reads,
 * which won't change; `failed` when it didn't load in time or the gateway erred, which may.
 * Either way the card draws what the page draws with no image.
 */
async function loadImage(url: string | null, timeoutMs = 6000): Promise<string | 'missing' | 'failed'> {
  if (!url) return 'missing'
  try {
    // `/media/{tx}` is the host's route (0239); resolve it here rather than fetch a relative URL.
    const tx = mediaRouteTx(url)
    const resolved = tx ? await resolveMedia(tx) : null
    if (resolved && resolved.status !== 'found') return resolved.status === 'missing' ? 'missing' : 'failed'
    const res = await fetch(resolved?.status === 'found' ? resolved.url : url, { signal: AbortSignal.timeout(timeoutMs) })
    if (res.status >= 500) return 'failed'
    if (!res.ok) return 'missing'
    const bytes = Buffer.from(await res.arrayBuffer())
    const type = sniffImage(bytes)
    return type ? `data:${type};base64,${bytes.toString('base64')}` : 'missing'
  } catch {
    return 'failed'
  }
}

export type CardHead = {
  kind: BandKind
  seedUid: string
  name: string
  /** Description or bio; empty when there is none. */
  text: string
  /** The page's host and path. */
  address: string
  accent: string
  /** The sealed `bannerStyle`, drawn when there is no cover. */
  bannerStyle: unknown
  cover: string | null
  /** The sealed `coverFocal` (0279): where the cover sits in the band, and its scale. */
  coverFocal: unknown
  /** The publication or portfolio logo, or the identity portrait. */
  mark: string | null
}

/** What the card shows of a publication head, from the same fields the page reads. */
export function publicationCardHead(publication: SeedRef, host: string): CardHead {
  return {
    kind: 'publication',
    seedUid: publication.seedUid,
    name: publicationName(publication.data),
    text: stringField(publication.data, 'description'),
    address: publicationHostAddress(publication, host),
    accent: seedAccent('publication', publication),
    bannerStyle: sealedBannerStyle(publication.data),
    coverFocal: sealedCoverFocal(publication.data),
    cover: publicationCoverUrl(publication.data),
    mark: mediaUrl(publication.data.logo),
  }
}

/** What the card shows of an identity head, from the same fields the page reads. */
export function identityCardHead(identity: SeedRef, host: string, keptBy?: SeedRef | null): CardHead {
  const name = identityName(identity.data)
  return {
    kind: 'identity',
    seedUid: identity.seedUid,
    name,
    text: keptBy ? `Kept by ${publicationName(keptBy.data)}, not claimed yet.` : identityBio(identity.data),
    address: `${host}${identityPath(identity)}`,
    accent: seedAccent('identity', identity),
    bannerStyle: sealedBannerStyle(identity.data),
    coverFocal: sealedCoverFocal(identity.data),
    cover: keptBy ? null : identityCoverUrl(identity.data),
    mark: keptBy ? null : identityAvatarUrl(identity.data),
  }
}

/**
 * What the card shows of a portfolio head, from the same fields `PortfolioPage` reads (0307). The
 * address is the canonical path, never the handle (principle 89).
 */
export function portfolioCardHead(portfolio: SeedRef, host: string): CardHead {
  return {
    kind: 'portfolio',
    seedUid: portfolio.seedUid,
    name: portfolioName(portfolio.data),
    text: stringField(portfolio.data, 'description'),
    address: `${host}${portfolioPath(portfolio)}`,
    accent: seedAccent('portfolio', portfolio),
    bannerStyle: sealedBannerStyle(portfolio.data),
    coverFocal: sealedCoverFocal(portfolio.data),
    cover: publicationCoverUrl(portfolio.data),
    mark: mediaUrl(portfolio.data.logo),
  }
}

const svgDataUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

/** What a card draws of a site under its own name. Null is PermaPress. */
export type CardBrand = { name: string; logo: BrandingFile | null } | null

export function cardBrand(site: SiteSettings = siteConfig()): CardBrand {
  const files = siteBranding(site)
  return files && { name: site.name, logo: files.logo }
}

/** A logo's own width and height; null when the file doesn't give them. Only their ratio matters to an SVG. */
function logoSize({ type, bytes }: BrandingFile): { width: number; height: number } | null {
  const size = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : null)
  if (type === 'image/png') {
    return bytes.length < 24 ? null : size(bytes.readUInt32BE(16), bytes.readUInt32BE(20))
  }
  const root = svgRoot(bytes.toString('utf8'))?.attributes ?? ''
  const attribute = (name: string) =>
    root.match(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`))?.[2]?.trim() ?? ''
  const length = (name: string) => Number(attribute(name).replace(/px$/, ''))
  const viewBox = attribute('viewBox').split(/[\s,]+/).map(Number)
  return size(length('width'), length('height')) ?? size(viewBox[2]!, viewBox[3]!)
}

/**
 * The logo as a PNG that fits the box, or null when the card doesn't draw it. resvg reads files an
 * SVG names, so only one that passes `cardMayRender` reaches it, and Satori sees only the PNG. The
 * logo is drawn as an image inside another SVG, which loses its `<text>`, so a logo with live text
 * isn't drawn at all.
 */
function rasterLogo(logo: BrandingFile, maxWidth: number, maxHeight: number) {
  const own = logoSize(logo)
  if (!own) return null
  if (logo.type === 'image/svg+xml') {
    const source = logo.bytes.toString('utf8')
    if (!cardMayRender(source) || /<(?:[\w-]+:)?text[\s/>]/.test(source)) return null
  }
  // A small PNG is not blown up.
  const most = logo.type === 'image/png' ? 1 : Infinity
  const scale = Math.min(maxWidth / own.width, maxHeight / own.height, most)
  const width = Math.round(own.width * scale)
  const height = Math.round(own.height * scale)
  if (width < 1 || height < 1) return null
  try {
    const drawn = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
        `<image width="${width}" height="${height}" href="data:${logo.type};base64,${logo.bytes.toString('base64')}"/></svg>`,
      // There is no text to set, and reading the system's fonts is slow.
      { font: { loadSystemFonts: false } },
    ).render()
    // A file the renderer can't read leaves every pixel clear.
    const { pixels } = drawn
    for (let alpha = 3; alpha < pixels.length; alpha += 4) {
      if (pixels[alpha]) return { src: `data:image/png;base64,${drawn.asPng().toString('base64')}`, width, height }
    }
    return null
  } catch {
    return null
  }
}

const oneLine = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

/** The site's mark at the foot of a head's card. */
function footMark(brand: CardBrand) {
  const type = { fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1, color: INK } as const
  if (!brand) return <div style={type}>PermaPress</div>
  const logo = brand.logo && rasterLogo(brand.logo, 300, 40)
  if (logo) return <img src={logo.src} width={logo.width} height={logo.height} />
  return <div style={{ ...type, lineHeight: 1.2, maxWidth: 340, ...oneLine }}>{brand.name}</div>
}

export async function cardElement(
  head: CardHead,
  brand: CardBrand = cardBrand(),
): Promise<{ element: React.ReactElement; complete: boolean }> {
  // A person's mark is round: the identity portrait, and the portfolio's mark (`Mark kind="identity"`).
  const round = head.kind !== 'publication'
  // Hex, so the band's fills and the initial's ground don't depend on the renderer's CSS colours.
  const accent = toHex(parseColour(head.accent))
  const loaded = await Promise.all([loadImage(head.cover), loadImage(head.mark)])
  const complete = !loaded.includes('failed')
  const [cover, mark] = loaded.map((l) => (l === 'missing' || l === 'failed' ? null : l))
  const band = cover ? null : bandBanner(head.kind, head.seedUid, accent, head.bannerStyle)

  // The publication mark at 112 with a 28 radius, or the round mark at 160, overlapping the banner's
  // lower edge by half, 64 from the left, with the paper ring.
  const markSize = round ? 160 : 112
  const radius = round ? markSize / 2 : 28
  const ring = 8
  const markTop = BANNER_H - markSize / 2

  const element = (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        backgroundColor: PAPER,
        fontFamily: 'Geist',
        color: INK,
      }}
    >
      <div
        style={{
          width: CARD_W,
          height: BANNER_H,
          display: 'flex',
          position: 'relative',
          backgroundColor: cover ? WASH : band!.background,
        }}
      >
        {cover ? (
          <img
            src={cover}
            width={CARD_W}
            height={BANNER_H}
            style={{ width: CARD_W, height: BANNER_H, ...coverFocalStyle(parseCoverFocal(head.coverFocal)) }}
          />
        ) : band!.svg ? (
          <img src={svgDataUrl(band!.svg)} width={CARD_W} height={BANNER_H} />
        ) : null}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 64 - ring,
          top: markTop - ring,
          width: markSize + ring * 2,
          height: markSize + ring * 2,
          borderRadius: radius + ring,
          backgroundColor: PAPER,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {mark ? (
          <img
            src={mark}
            width={markSize}
            height={markSize}
            style={{ width: markSize, height: markSize, borderRadius: radius, objectFit: 'cover' }}
          />
        ) : (
          <div
            style={{
              width: markSize,
              height: markSize,
              borderRadius: radius,
              backgroundColor: accent,
              color: '#ffffff',
              fontWeight: 700,
              fontSize: Math.round(markSize * 0.42),
              lineHeight: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {round ? initials(head.name) : markLetter(head.name)}
          </div>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          padding: `${markSize / 2 + (round ? 18 : 26)}px 64px 38px`,
        }}
      >
        <div
          style={{
            fontSize: 64,
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: '-0.03em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {head.name}
        </div>
        {head.text ? (
          <div
            style={{
              marginTop: 10,
              fontSize: 30,
              fontWeight: 400,
              lineHeight: 1.28,
              color: INK_2,
              display: 'block',
              lineClamp: 2,
              overflow: 'hidden',
            }}
          >
            {head.text}
          </div>
        ) : null}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: 16,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              fontFamily: 'Geist Mono',
              fontSize: 24,
              letterSpacing: '-0.01em',
              color: INK_3,
              // An owner's logo or name is wider than our wordmark.
              maxWidth: brand ? 700 : 820,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {head.address}
          </div>
          {footMark(brand)}
        </div>
      </div>
    </div>
  )
  return { element, complete }
}

export type RenderedCard = {
  png: Uint8Array<ArrayBuffer>
  /**
   * False when the head names a cover, logo or portrait that didn't load in time, or whose gateway
   * erred, and the card drew without it. The endpoint caches such a card briefly, so the next request draws it whole.
   */
  complete: boolean
}

const layOut = (element: React.ReactElement) =>
  satori(element, { width: CARD_W, height: CARD_H, fonts: FONTS })

const toPng = (svg: string) => new Uint8Array(new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng())

/** The card as SVG, laid out by Satori. */
export async function cardSvg(head: CardHead, brand?: CardBrand): Promise<{ svg: string; complete: boolean }> {
  const { element, complete } = await cardElement(head, brand)
  return { svg: await layOut(element), complete }
}

/** The card as PNG bytes. */
export async function renderCard(head: CardHead, brand?: CardBrand): Promise<RenderedCard> {
  const { svg, complete } = await cardSvg(head, brand)
  return { png: toPng(svg), complete }
}

/** The default card: the site's logo or name over its address. */
export function siteCardElement(brand: NonNullable<CardBrand>, address: string): React.ReactElement {
  const logo = brand.logo && rasterLogo(brand.logo, 760, 240)
  return (
    <div
      style={{
        width: CARD_W,
        height: CARD_H,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: PAPER,
        fontFamily: 'Geist',
        color: INK,
      }}
    >
      {/* Padded here: padding on the fixed height above would add to it. */}
      <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, padding: '64px 64px 38px' }}>
        <div style={{ display: 'flex', flexGrow: 1, alignItems: 'center' }}>
          {logo ? (
            <img src={logo.src} width={logo.width} height={logo.height} />
          ) : (
            <div
              style={{
                display: 'block',
                width: CARD_W - 128,
                fontSize: 88,
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
                wordBreak: 'break-word',
                lineClamp: 3,
                overflow: 'hidden',
              }}
            >
              {brand.name}
            </div>
          )}
        </div>
        {/* A site with no name of its own is named by its address, printed above already. */}
        {logo || brand.name !== address ? (
          <div style={{ fontFamily: 'Geist Mono', fontSize: 24, letterSpacing: '-0.01em', color: INK_3, ...oneLine }}>
            {address}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export async function renderSiteCard(brand: NonNullable<CardBrand>, address: string) {
  return { png: toPng(await layOut(siteCardElement(brand, address))) }
}
