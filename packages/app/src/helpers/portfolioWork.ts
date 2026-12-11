/**
 * Add work (0197): one clip per pasted link or dropped file. A link's row starts with `kind: page`
 * and a title from the slug; the fetch (`services/addPortfolioWork`) replaces them with what the
 * page says. No SDK import; tested by `scripts/test-portfolio-lists.ts`.
 */
import {
  copySavedAt,
  isSeedUid,
  portfolioClipFacts,
  portfolioHost,
  portfolioKind,
  portfolioKindLabel,
  type PortfolioClip,
  type PortfolioClipPost,
} from '@permapress/imprint'

/** Text attests with a 255-character default limit; longer URLs are refused until a record decides. */
export const PORTFOLIO_URL_MAX = 255

/**
 * The largest file a clip keeps: a dropped file, a fetched one, or an image in a saved copy. Files
 * this size are not yet shown to publish safely from the browser (seed-publish-large-files.md);
 * the cap rises when Phase 0 check 4's rerun at 1, 5 and 10 MB reports.
 */
export const PORTFOLIO_FILE_MAX_BYTES = 1024 * 1024

/** The cap as the author reads it: *1 MB*. */
export function fileCapLabel(bytes = PORTFOLIO_FILE_MAX_BYTES): string {
  const mb = bytes / (1024 * 1024)
  return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`
}

/** Why a pasted line wasn't added (0268). */
export type SkipReason = 'inPortfolio' | 'repeated' | 'notLink' | 'tooLong'

export type ParsedWork = {
  /** New links, in the order pasted, each once. */
  urls: string[]
  /** Links already in the portfolio, or pasted twice. */
  duplicates: string[]
  /** Lines that aren't an http(s) link or a bare host. */
  notLinks: string[]
  tooLong: string[]
  /** Every line not added, trimmed as pasted, in order, with why. These stay in the field (0268). */
  skipped: Array<{ line: string; reason: SkipReason }>
}

/** The URL, normalised for comparison: no hash, no trailing slash, host lowercased. */
export function urlKey(url: string): string {
  try {
    const u = new URL(url.trim())
    u.hash = ''
    const path = u.pathname.replace(/\/+$/, '')
    return `${u.protocol}//${u.host.toLowerCase()}${path}${u.search}`
  } catch {
    return url.trim()
  }
}

/**
 * A host as an author types one (0268): dot-separated labels of letters, digits and inner hyphens,
 * ending in a TLD of letters (or punycode), with an optional port. No scheme, user or spaces.
 */
const BARE_HOST =
  /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:\p{L}{2,63}|xn--[a-z0-9-]{1,59})(?::\d{1,5})?$/iu

/** A line with no scheme whose host checks out gets `https://`: `example.com/story` → a link. */
function withScheme(line: string): string | null {
  if (BARE_HOST.test(line.split(/[/?#]/, 1)[0]!)) return `https://${line}`
  return /^[a-z][a-z0-9+.-]*:/i.test(line) ? line : null
}

function asLink(line: string): string | null {
  const candidate = withScheme(line)
  if (!candidate) return null
  try {
    const u = new URL(candidate)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    if (!u.hostname.includes('.')) return null
    return u.toString()
  } catch {
    return null
  }
}

/** Splits pasted text into links to add and the lines that won't be added, with why. */
export function parseAddWork(text: string, existingUrls: readonly string[]): ParsedWork {
  const existing = new Set(existingUrls.filter(Boolean).map(urlKey))
  const seen = new Set(existing)
  const out: ParsedWork = { urls: [], duplicates: [], notLinks: [], tooLong: [], skipped: [] }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const url = asLink(line)
    if (!url) {
      out.notLinks.push(line)
      out.skipped.push({ line, reason: 'notLink' })
      continue
    }
    if (url.length > PORTFOLIO_URL_MAX) {
      out.tooLong.push(url)
      out.skipped.push({ line, reason: 'tooLong' })
      continue
    }
    const key = urlKey(url)
    if (seen.has(key)) {
      out.duplicates.push(url)
      out.skipped.push({ line, reason: existing.has(key) ? 'inPortfolio' : 'repeated' })
      continue
    }
    seen.add(key)
    out.urls.push(url)
  }
  return out
}

/** Why one line wasn't added, as the field prints it under that line (0268). */
export function skipReasonFact(reason: SkipReason): string {
  switch (reason) {
    case 'inPortfolio':
      return 'Already in this portfolio.'
    case 'repeated':
      return 'Pasted twice. The first one was added.'
    case 'notLink':
      return 'Not a link or a web address.'
    case 'tooLong':
      return `Longer than ${PORTFOLIO_URL_MAX} characters.`
  }
}

/** The line over the field's list of lines not added (0268): how many were added, and how many weren't. */
export function skippedHeading(added: number, skipped: number): string {
  const lines = skipped === 1 ? 'This line wasn’t added' : `These ${skipped} lines weren’t added`
  if (!added) return `${lines}.`
  return `Added ${added === 1 ? 'one link' : `${added} links`}. ${lines}.`
}

/**
 * A title from the URL's last path segment: `/2025/06/tidewater-pensions.html` → *Tidewater
 * pensions*. Numeric-only segments (dates, ids) are skipped. Falls back to the host.
 */
export function titleFromSlug(url: string): string {
  let segments: string[] = []
  try {
    segments = new URL(url).pathname.split('/').filter(Boolean)
  } catch {
    return url
  }
  for (let i = segments.length - 1; i >= 0; i--) {
    let seg = segments[i]!
    try {
      seg = decodeURIComponent(seg)
    } catch {
      // keep the raw segment
    }
    seg = seg.replace(/\.(html?|php|aspx?)$/i, '')
    const words = seg
      .split(/[-_+\s.]+/)
      .filter(Boolean)
    if (!words.length || words.every((w) => /^\d+$/.test(w))) continue
    const text = words.join(' ')
    return text.charAt(0).toUpperCase() + text.slice(1)
  }
  return portfolioHost(url) || url
}

/* ------------------------------------------------------------------ what a row says */

/** Ideas under an unnamed section (0200). Names already used drop out. */
export const SECTION_NAME_IDEAS = [
  'Reporting',
  'Features',
  'Essays',
  'Columns',
  'Photography',
  'Radio',
  'Video',
  'Selected work',
] as const

export function sectionNameIdeas(usedNames: readonly string[]): string[] {
  const used = new Set(usedNames.map((n) => n.trim().toLowerCase()).filter(Boolean))
  return SECTION_NAME_IDEAS.filter((n) => !used.has(n.toLowerCase()))
}

/* ------------------------------------------------------------------ dropped files */

export type FileKind = 'image' | 'document' | 'audio'

/** Image → `image`, PDF → `document`, audio → `audio` (0197); anything else isn't added. */
export function kindForFile(file: { type?: string; name?: string }): FileKind | null {
  const type = (file.type ?? '').toLowerCase()
  const name = (file.name ?? '').toLowerCase()
  if (type.startsWith('image/')) return 'image'
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'document'
  if (type.startsWith('audio/') || /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav)$/.test(name)) return 'audio'
  return null
}

/** A title from a file name: `tidewater_pensions-final.pdf` → *Tidewater pensions final*. */
export function titleFromFileName(name: string): string {
  const words = name
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .split(/[-_+\s.]+/)
    .filter(Boolean)
  if (!words.length) return name
  const text = words.join(' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export type ParsedFiles<F> = {
  files: Array<{ file: F; kind: FileKind }>
  tooLarge: F[]
  notWork: F[]
}

/** Splits dropped files into those a clip can keep and those refused, with why. */
export function parseDroppedFiles<F extends { type?: string; name?: string; size: number }>(
  files: readonly F[],
  maxBytes = PORTFOLIO_FILE_MAX_BYTES,
): ParsedFiles<F> {
  const out: ParsedFiles<F> = { files: [], tooLarge: [], notWork: [] }
  for (const file of files) {
    const kind = kindForFile(file)
    if (!kind) out.notWork.push(file)
    else if (file.size > maxBytes) out.tooLarge.push(file)
    else out.files.push({ file, kind })
  }
  return out
}

/** One sentence naming the files not added and why, or null. The limit is named (0205). */
export function refusedFilesSentence(parsed: ParsedFiles<unknown>, maxBytes = PORTFOLIO_FILE_MAX_BYTES): string | null {
  const parts: string[] = []
  const n = (count: number, one: string, many: string) => (count === 1 ? one : `${count} ${many}`)
  if (parsed.tooLarge.length) {
    parts.push(`${n(parsed.tooLarge.length, 'one file is', 'files are')} over ${fileCapLabel(maxBytes)}, the largest a clip can keep for now`)
  }
  if (parsed.notWork.length) {
    parts.push(`${n(parsed.notWork.length, 'one file isn’t', 'files aren’t')} a photo, PDF or audio`)
  }
  if (!parts.length) return null
  return `Not added: ${parts.join('; ')}.`
}

/* ------------------------------------------------------------------ what a row says */

/** How a link's fetch ended, when it didn't save a copy (0197). Kept for the page load only. */
export type FetchOutcome = 'unreadable' | 'gone' | 'tooLarge' | 'signedOut' | 'failed'

export function isFetchOutcome(result: unknown): result is FetchOutcome {
  return result === 'unreadable' || result === 'gone' || result === 'tooLarge' || result === 'signedOut' || result === 'failed'
}

/** The words for an outcome (principle 13: the fact, nothing more; no warning colour, principle 12). */
export function fetchOutcomeFact(outcome: FetchOutcome): string {
  switch (outcome) {
    case 'unreadable':
      return 'Couldn’t read this page.'
    case 'gone':
      return 'This page is gone.'
    case 'tooLarge':
      return `Over ${fileCapLabel()}. Link only.`
    case 'signedOut':
      return 'Link only. Sign in to save a copy.'
    case 'failed':
      return 'Couldn’t fetch this link.'
  }
}

/* ------------------------------------------------------------------ your posts */

/** A post's version row as the device holds it (`versions`). */
export type PostVersionRow = {
  uid?: string | null
  localId?: string | null
  createdAt?: number | null
  attestationCreatedAt?: number | null
  revokedAt?: number | null
}

/** An EAS uid (imprint's `isSeedUid`). A draft version has none. */
const isAttestedUid = isSeedUid

/** A post's attested versions on this device, oldest first. Revoked ones count: they were versions. */
export function attestedPostVersions<R extends PostVersionRow>(rows: readonly R[]): R[] {
  const at = (r: PostVersionRow) => r.attestationCreatedAt ?? r.createdAt ?? 0
  return rows.filter((r) => isAttestedUid(r.uid)).sort((a, b) => at(a) - at(b))
}

/** A version's number: its place among the post's attested versions, from 1. Null when not held. */
export function postVersionNumber(rows: readonly PostVersionRow[], versionUid: string): number | null {
  const want = versionUid.toLowerCase()
  const at = attestedPostVersions(rows).findIndex((r) => r.uid!.toLowerCase() === want)
  return at < 0 ? null : at + 1
}

/**
 * The version a clip pins when a post is added (0134, 0205): the newest attested version that
 * isn't revoked. A draft version isn't published, so it is never pinned. Null when the post has
 * none, which keeps it out of the picker.
 */
export function pinnableVersion<R extends PostVersionRow>(
  rows: readonly R[],
): { uid: string; number: number; row: R } | null {
  const attested = attestedPostVersions(rows)
  for (let i = attested.length - 1; i >= 0; i--) {
    const row = attested[i]!
    if (!row.revokedAt) return { uid: row.uid!, number: i + 1, row }
  }
  return null
}

/** A post's metadata row as the device holds it, for reading one version's words. */
export type PostMetadataRow = {
  propertyName?: string | null
  propertyValue?: unknown
  uid?: string | null
  versionUid?: string | null
  versionLocalId?: string | null
  attestationCreatedAt?: number | null
  createdAt?: number | null
  revokedAt?: number | null
}

export type PinnedPostWords = { title: string; summary: string; datePublished: string; slug: string }

/**
 * What a version of a post says, from its attested rows only: a local edit since isn't published
 * and isn't what the clip pins. Per property, the newest live row on that version (a patch publish
 * attests onto the same version); a revoked row drops out, as it does from the site's read (0211).
 * `asOf` (ms) leaves out rows attested after it, so a patch made after the pin doesn't show.
 * Empty strings for what the version doesn't hold.
 */
export function pinnedPostWords(
  rows: readonly PostMetadataRow[],
  version: { uid: string; localId?: string | null; asOf?: number | null },
): PinnedPostWords {
  const uid = version.uid.toLowerCase()
  const at = (r: PostMetadataRow) => r.attestationCreatedAt ?? r.createdAt ?? 0
  const asOf = version.asOf ?? null
  const onVersion = rows.filter(
    (r) =>
      isAttestedUid(r.uid) &&
      !r.revokedAt &&
      ((r.versionUid ?? '').toLowerCase() === uid || (!!version.localId && r.versionLocalId === version.localId)) &&
      (asOf === null || at(r) <= asOf),
  )
  const value = (name: string) => {
    const row = onVersion
      .filter((r) => r.propertyName === name)
      .sort((a, b) => at(b) - at(a))[0]
    return typeof row?.propertyValue === 'string' ? row.propertyValue : ''
  }
  return { title: value('title'), summary: value('summary'), datePublished: value('datePublished'), slug: value('slug') }
}

/**
 * The date a post's clip is written with, so it takes its place in date order (0200): the pinned
 * version's own `datePublished`, else the day that version was attested (ms), else none.
 */
export function pinnedPostDate(words: Pick<PinnedPostWords, 'datePublished'>, attestedAtMs?: number | null): string {
  if (words.datePublished.trim()) return words.datePublished.trim()
  if (!attestedAtMs) return ''
  const day = new Date(attestedAtMs)
  return Number.isNaN(day.getTime()) ? '' : day.toISOString().slice(0, 10)
}

/**
 * *Version {n} pinned* (0202). The number is read from the versions this device holds; when the
 * pinned one isn't among them, the row says a version is pinned and doesn't guess which.
 */
export function pinnedVersionFact(number: number | null | undefined): string {
  return number ? `Version ${number} pinned` : 'Version pinned'
}

/**
 * The one fact on the right of a row (0202). A copy we took says when (`savedAt`, 0199): a page's
 * html, or a file fetched from its link. A file the author dropped is theirs and has no date; on a
 * page it stands as the copy. A PermaPress post says which version it pins. Otherwise *Link only*.
 */
export function clipStateFact(clip: {
  url?: unknown
  kind?: unknown
  copy?: unknown
  savedAt?: unknown
  file?: unknown
  image?: unknown
  /** A PermaPress post the clip pins, and that version's number when the device holds it. */
  post?: unknown
  postVersionNumber?: number | null
  formatDate: (iso: string) => string
}): string {
  const has = (v: unknown) => typeof v === 'string' && v.trim() !== ''
  const kind = has(clip.kind) ? String(clip.kind) : 'page'
  // A post needs no saved copy; the clip pins a version (0199).
  if (kind === 'post' && has(clip.post)) return pinnedVersionFact(clip.postVersionNumber)
  const saved = has(clip.savedAt) ? `Copy saved ${clip.formatDate(String(clip.savedAt))}` : null
  if (has(clip.copy) && saved) return saved
  const kept = has(clip.file) || (kind === 'image' && has(clip.image))
  if (kept) return saved ?? (kind === 'page' ? 'PDF kept as the copy' : 'File kept')
  if (has(clip.url)) return 'Link only'
  return ''
}

/** A clip's stored text as the authoring app reads it, before it is a card's clip. */
export type ClipFieldValues = {
  kind: string
  url: string
  title: string
  outlet: string
  role: string
  note: string
  datePublished: string
  copy: string
  savedAt: string
  duration: string
  width: string
  height: string
  pages: string
  hasFile: boolean
  hasImage: boolean
}

/**
 * A clip as the card reads it (0198), from the app's fields. Preview hands it to the card; the
 * manage row prints its facts, so the author sees the facts readers will see (G13-01). Files and
 * images are local until Publish, so it has no URLs.
 */
export function portfolioClipFromFields(id: string, f: ClipFieldValues, post: PortfolioClipPost | null): PortfolioClip {
  const kind = portfolioKind(f.kind || 'page')
  return {
    id,
    kind,
    url: f.url,
    title: f.title,
    outlet: f.outlet,
    role: f.role,
    note: f.note,
    datePublished: f.datePublished,
    imageUrl: null,
    fileUrl: null,
    hasFile: f.hasFile,
    hasImage: f.hasImage,
    copySavedAt: copySavedAt({
      savedAt: f.savedAt,
      copy: f.copy,
      file: f.hasFile ? 'file' : '',
      image: f.hasImage ? 'image' : '',
      kind,
    }),
    duration: f.duration,
    width: f.width,
    height: f.height,
    pages: f.pages,
    post,
  }
}

/** The facts line a row and the sheet print: the kind word, then the card's facts for the kind. */
export function clipFactsLine(clip: PortfolioClip): string[] {
  return [portfolioKindLabel(clip.kind), ...portfolioClipFacts(clip)]
}
