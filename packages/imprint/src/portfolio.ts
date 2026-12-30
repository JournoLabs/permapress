import { formatShortDateMs } from './format'
import { mediaUrl } from './media'
import { stringField } from './seedData'

/**
 * A portfolio as the public page and Preview print it (0198, 0200, 0205). Plain values only:
 * `apps/reader` builds these from query records (`portfolioListing`), the authoring app from local
 * Seed items, and both hand them to the same reader components.
 */

/** Stored kinds (0205, 0210). */
export type PortfolioKind = 'page' | 'site' | 'image' | 'video' | 'audio' | 'document' | 'post'
export type PortfolioView = 'list' | 'grid' | 'gallery'
export type PortfolioOrder = 'date' | 'manual'

const KIND_WORDS: Record<PortfolioKind, string> = {
  page: 'Article',
  site: 'Site',
  image: 'Photograph',
  video: 'Video',
  audio: 'Episode',
  document: 'PDF',
  post: 'Post',
}

export function portfolioKind(value: unknown): PortfolioKind {
  return typeof value === 'string' && value in KIND_WORDS ? (value as PortfolioKind) : 'page'
}

/** The word a card prints for a kind (0198). A word, never a hue (principle 58). */
export function portfolioKindLabel(kind: unknown): string {
  return KIND_WORDS[portfolioKind(kind)]
}

/** The kinds in the order the authoring app's Kind select lists them, each with its word. */
export const PORTFOLIO_KINDS: readonly { value: PortfolioKind; label: string }[] = (
  Object.keys(KIND_WORDS) as PortfolioKind[]
).map((value) => ({ value, label: KIND_WORDS[value] }))

export const PORTFOLIO_VIEWS: readonly PortfolioView[] = ['list', 'grid', 'gallery']

/** The word a section's view is named by: *List*, *Grid*, *Gallery*. */
export function portfolioViewLabel(view: unknown): string {
  const v = portfolioView(view)
  return v.charAt(0).toUpperCase() + v.slice(1)
}

export function portfolioView(value: unknown): PortfolioView {
  return value === 'grid' || value === 'gallery' ? value : 'list'
}

/** Whether a section may be shown as Gallery (0200, 0340): it has items, and each has an image. */
export function portfolioGalleryOk(clips: readonly Pick<PortfolioClip, 'hasImage'>[]): boolean {
  return clips.length > 0 && clips.every((clip) => clip.hasImage)
}

export function portfolioOrder(value: unknown): PortfolioOrder {
  return value === 'manual' ? 'manual' : 'date'
}

/** A PermaPress post a clip pins (0205): the pinned version's words and where it reads. */
export type PortfolioClipPost = {
  title: string
  summary: string
  /**
   * A path here, or, for a post the site doesn't show, its `https://` address on its title's own site
   * (0361). Null when there is neither: the clip prints its words and links nowhere (0357).
   */
  href: string | null
}

export type PortfolioClip = {
  /** The clip's seed uid, or its local id in Preview. */
  id: string
  kind: PortfolioKind
  url: string
  title: string
  outlet: string
  role: string
  note: string
  /** As stored: `YYYY-MM-DD` or an ISO time. */
  datePublished: string
  /** Public URLs; null when the clip has none, or in Preview, where files are local until Publish. */
  imageUrl: string | null
  fileUrl: string | null
  /** A file is kept (ours, or the author's). Preview knows this without a URL. */
  hasFile: boolean
  hasImage: boolean
  /** The ISO time a copy was taken (0199). Empty when no copy we took is kept. */
  copySavedAt: string
  duration: string
  width: string
  height: string
  pages: string
  post: PortfolioClipPost | null
}

export type PortfolioSection = {
  id: string
  name: string
  view: PortfolioView
  order: PortfolioOrder
  clips: PortfolioClip[]
}

const has = (v: unknown) => v != null && v !== '' && !(Array.isArray(v) && v.length === 0)

/**
 * When a copy we took is kept (0199): a page's `copy`, or a file fetched from its link, each with
 * `savedAt`. A file the author dropped has no `savedAt`: it is theirs, not a copy we took.
 */
export function copySavedAt(fields: {
  savedAt?: unknown
  copy?: unknown
  file?: unknown
  image?: unknown
  kind?: unknown
}): string {
  const savedAt = typeof fields.savedAt === 'string' ? fields.savedAt.trim() : ''
  if (!savedAt) return ''
  const kept =
    has(fields.copy) || has(fields.file) || (portfolioKind(fields.kind) === 'image' && has(fields.image))
  return kept ? savedAt : ''
}

/** A clip from an assembled record's data (query's, or a flat expanded relation). */
export function portfolioClipFromData(
  id: string,
  data: Record<string, unknown>,
  post: PortfolioClipPost | null = null,
): PortfolioClip {
  const imageUrl = mediaUrl(data.image)
  const fileUrl = mediaUrl(data.file)
  const kind = portfolioKind(data.kind)
  return {
    id,
    kind,
    url: stringField(data, 'url'),
    title: stringField(data, 'title'),
    outlet: stringField(data, 'outlet'),
    role: stringField(data, 'role'),
    note: stringField(data, 'note'),
    datePublished: stringField(data, 'datePublished', 'date_published'),
    imageUrl,
    fileUrl,
    hasFile: fileUrl != null,
    hasImage: imageUrl != null,
    copySavedAt: copySavedAt({ savedAt: data.savedAt ?? data.saved_at, copy: data.copy, file: fileUrl, image: imageUrl, kind }),
    duration: stringField(data, 'duration'),
    width: stringField(data, 'width'),
    height: stringField(data, 'height'),
    pages: stringField(data, 'pages'),
    post,
  }
}

/** The host without `www.`, or '' when the URL doesn't parse. */
export function portfolioHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '')
  } catch {
    return ''
  }
}

/** The outlet as the author or the page named it, else the link's host. */
export function portfolioClipSource(clip: Pick<PortfolioClip, 'outlet' | 'url'>): string {
  return clip.outlet || portfolioHost(clip.url)
}

function dateMs(raw: string): number | null {
  const value = raw.trim()
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? null : ms
}

/** *14 Jun 2025*, read in UTC so a date-only value prints its own day everywhere. */
export function formatClipDate(raw: string): string {
  const ms = dateMs(raw)
  if (ms == null) return raw.trim()
  return formatShortDateMs(ms)
}

/** The year a clip ran, for List's year groups; '' when undated. */
export function clipYear(clip: Pick<PortfolioClip, 'datePublished'>): string {
  const ms = dateMs(clip.datePublished)
  return ms == null ? '' : String(new Date(ms).getUTCFullYear())
}

/**
 * A published section in `date` order is newest first (0200); undated clips keep their list order
 * after the dated ones. `manual` is the list order. The authoring app also puts unpublished clips
 * on top (0197); a published page has none.
 */
export function orderPortfolioClips<T extends Pick<PortfolioClip, 'datePublished'>>(
  clips: readonly T[],
  order: PortfolioOrder,
): T[] {
  if (order !== 'date') return [...clips]
  return clips
    .map((clip, index) => ({ clip, index, ms: dateMs(clip.datePublished) }))
    .sort((a, b) => {
      if (a.ms != null && b.ms != null && a.ms !== b.ms) return b.ms - a.ms
      if (a.ms != null && b.ms == null) return -1
      if (a.ms == null && b.ms != null) return 1
      return a.index - b.index
    })
    .map((x) => x.clip)
}

/**
 * The facts after the kind word (0198): Article outlet · date · role; Site host · role · date
 * (0210); Photograph dimensions · role · date; Video platform · date · duration; Episode show · role · duration; PDF outlet ·
 * date · pages; Post network · date.
 */
export function portfolioClipFacts(clip: PortfolioClip): string[] {
  const source = portfolioClipSource(clip)
  const date = clip.datePublished ? formatClipDate(clip.datePublished) : ''
  const dims = clip.width && clip.height ? `${clip.width} × ${clip.height}` : ''
  const pages = clip.pages ? `${clip.pages} ${clip.pages === '1' ? 'page' : 'pages'}` : ''
  switch (clip.kind) {
    case 'site':
      return [source, clip.role, date].filter(Boolean)
    case 'image':
      return [dims, clip.role, date].filter(Boolean)
    case 'video':
      return [source, date, clip.duration].filter(Boolean)
    case 'audio':
      return [source, clip.role, clip.duration].filter(Boolean)
    case 'document':
      return [source, date, pages].filter(Boolean)
    case 'post':
      return [clip.post ? 'PermaPress' : source, date].filter(Boolean)
    default:
      return [source, date, clip.role].filter(Boolean)
  }
}

/**
 * An icon as the clip's image: a site's own (0210), one picked in *Change image* (0266) or a
 * platform's (0318). Only an icon is stored with a size, square at its edge, so a square image is
 * drawn contained, not cropped. An image clip's size is its file's, so its photo always covers.
 */
export function portfolioClipIsIcon(clip: Pick<PortfolioClip, 'kind' | 'width' | 'height'>): boolean {
  return clip.kind !== 'image' && clip.width !== '' && clip.width === clip.height
}

/** The clip's title, else what it is from (never blank). */
export function portfolioClipTitle(clip: PortfolioClip): string {
  return clip.title || clip.post?.title || portfolioClipSource(clip) || 'Untitled'
}

/** Width over height when both are known, for Gallery's rows (nothing cropped, 0200). */
export function portfolioClipAspect(clip: Pick<PortfolioClip, 'width' | 'height'>): number | null {
  const w = Number(clip.width)
  const h = Number(clip.height)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null
  return w / h
}

/** Plain fields from a section record or an expanded section object (flat, or with `data`). */
export function portfolioSectionFields(value: Record<string, unknown>) {
  const data =
    value.data && typeof value.data === 'object' ? (value.data as Record<string, unknown>) : value
  return {
    data,
    name: stringField(data, 'name'),
    view: portfolioView(data.layout),
    order: portfolioOrder(data.order),
  }
}
