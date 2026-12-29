/**
 * A site's own logo and icon, read from the folder `SITE_BRANDING_DIR` names. permapress.xyz has
 * its own files and reads no folder.
 */
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { negativeCacheHeaders, shareImageCacheHeaders } from './cacheHeaders'
import type { SiteSettings } from '../../site-settings.mjs'
// Inlined so it ships inside the server build.
import defaultIcon from '../../branding-default/icon.png?inline'

export type BrandingFile = {
  bytes: Buffer
  type: 'image/svg+xml' | 'image/png'
  /** The first 8 hex digits of the bytes' SHA-256, for the file's address. */
  version: string
}

export type Branding = { logo: BrandingFile | null; icon: BrandingFile }

const MAX_BYTES = 1024 * 1024

const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex').slice(0, 8)

const brandingFile = (bytes: Buffer, type: BrandingFile['type']): BrandingFile => ({
  bytes,
  type,
  version: digest(bytes),
})

/** What may come before an SVG's root: space, the XML declaration, comments and a doctype. */
const SVG_PROLOG = /\s+|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE(?:[^>[]|\[[\s\S]*?\])*>/iy

/** An SVG's root element, its prefix and attributes, or null when the root is something else. */
export function svgRoot(source: string): { prefix: string; attributes: string } | null {
  let at = source.startsWith('\uFEFF') ? 1 : 0
  // One piece at a time: a single pattern over all of them backtracks badly on many comments.
  for (SVG_PROLOG.lastIndex = at; SVG_PROLOG.test(source); ) at = SVG_PROLOG.lastIndex
  const root = /<(svg:)?svg(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/y
  root.lastIndex = at
  const found = root.exec(source)
  return found && { prefix: found[1] ?? '', attributes: found[2]! }
}

/**
 * Whether the share card may give an SVG to the renderer, which reads the image files an SVG names
 * on this server (through `<feImage>`, for one). An allowlist: no entities, which can hide an
 * element or repeat one for minutes; every `href` a fragment or an inline PNG or JPEG; every
 * `url()` a fragment.
 */
export function cardMayRender(source: string): boolean {
  if (/<!ENTITY/i.test(source)) return false
  // Looked ahead at from every `href=`, so one written inside another value can't swallow the next.
  if (/(?<![\w-])href\s*=(?!\s*["'](?:#|data:image\/(?:png|jpeg)[;,]))/.test(source)) return false
  return !/url\s*\((?!\s*["']?#)/i.test(source)
}

/**
 * Stops the start for an SVG logo that would show as a broken image in every header. One the card
 * may not render is left to the browser, which loads no outside file for an SVG in an `<img>`.
 */
function checkSvgShows(path: string, source: string) {
  const { prefix } = svgRoot(source)!
  const name = prefix ? 'xmlns:svg' : 'xmlns'
  // An entity for the namespace, as some drawing programs write it, is read by browsers.
  const namespace = new RegExp(`\\s${name}\\s*=\\s*(["'])(?:http://www\\.w3\\.org/2000/svg|&[^"';]+;)\\1`)
  if (!namespace.test(svgRoot(source)!.attributes)) {
    throw new Error(
      `${path} would show as a broken image. Add ${name}="http://www.w3.org/2000/svg" to its <${prefix}svg> tag.`,
    )
  }
  if (!cardMayRender(source)) return
  try {
    new Resvg(source, { font: { loadSystemFonts: false } })
  } catch (error) {
    throw new Error(`${path} can't be read as an SVG: ${(error as Error).message}. Export it again, or use logo.png.`)
  }
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** The file, or null when it or the folder isn't there. */
function readImage(dir: string, name: string): BrandingFile | null {
  const path = join(dir, name)
  const size = statSync(path, { throwIfNoEntry: false })?.size
  if (size === undefined) return null
  const svg = name.endsWith('.svg')
  const rule = `${svg ? 'An SVG' : 'A PNG'} of up to 1 MiB is needed.`
  if (size > MAX_BYTES) throw new Error(`${path} is over 1 MiB. ${rule}`)
  const bytes = readFileSync(path)
  const matches = svg ? svgRoot(bytes.toString('utf8')) !== null : bytes.subarray(0, 8).equals(PNG_SIGNATURE)
  if (!matches) throw new Error(`${path} is not ${svg ? 'an SVG' : 'a PNG'}. ${rule}`)
  if (svg) checkSvgShows(path, bytes.toString('utf8'))
  return brandingFile(bytes, svg ? 'image/svg+xml' : 'image/png')
}

export function readBranding(dir: string | undefined): Branding {
  const read = (name: string) => (dir ? readImage(dir, name) : null)
  return {
    logo: read('logo.svg') ?? read('logo.png'),
    icon:
      read('icon.png') ??
      brandingFile(Buffer.from(defaultIcon.slice(defaultIcon.indexOf(',') + 1), 'base64'), 'image/png'),
  }
}

let branding: Branding | undefined

/**
 * This site's files, read once per process; null on permapress.xyz. The folder is a setting of the
 * running server, so a build doesn't record it.
 */
export function siteBranding(site: SiteSettings): Branding | null {
  if (site.permapress) return null
  return (branding ??= readBranding(process.env.SITE_BRANDING_DIR?.trim() || undefined))
}

/** Moves when anything a share card draws of the site does, so the cards get new addresses. */
export function brandVersion(site: SiteSettings, { logo }: Branding): string {
  return digest(JSON.stringify([site.name, site.address, logo?.version ?? null]))
}

/** The name a file is served under, at `/branding/{name}`. */
const servedName = (role: 'logo' | 'icon', file: BrandingFile) =>
  `${role}.${file.type === 'image/png' ? 'png' : 'svg'}`

export const brandingPath = (role: 'logo' | 'icon', file: BrandingFile) =>
  `/branding/${servedName(role, file)}?v=${file.version}`

/** The head's icon links. An owner's site has no web manifest: ours names PermaPress. */
export function iconLinks(files: Branding | null) {
  if (!files) return [{ rel: 'icon', href: '/favicon.ico', sizes: 'any' }]
  const href = brandingPath('icon', files.icon)
  return [
    { rel: 'icon', type: files.icon.type, href },
    { rel: 'apple-touch-icon', href },
  ]
}

/** `/branding/{name}`. An SVG can hold scripts, so nothing served here may run or load anything. */
export function brandingResponse(name: string | undefined, files: Branding | null): Response {
  const file = (['logo', 'icon'] as const)
    .map((role) => [role, files?.[role]] as const)
    .find(([role, found]) => found && servedName(role, found) === name)?.[1]
  if (!file) return new Response(null, { status: 404, headers: negativeCacheHeaders() })
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      ...shareImageCacheHeaders(),
      'Content-Type': file.type,
      'Content-Length': String(file.bytes.length),
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
