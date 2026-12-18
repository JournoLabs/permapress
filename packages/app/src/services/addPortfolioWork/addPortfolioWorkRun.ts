import { defineRun, type RunDefinition, type RunRow, type RunView } from 'durable-runs'
import type { CardRun } from '~/helpers/runningCard'
import type { PortfolioImageCandidate, PortfolioResolveResponse } from '~/helpers/portfolioApi'
import type { FetchOutcome, FileKind } from '~/helpers/portfolioWork'

/**
 * One row of Add work (0197), from the moment its clip exists until it holds what we could keep,
 * as a durable run ("Spec: durable runs in the browser"): a tab closed mid-run finishes the clip on the
 * next load. Every side effect is a dependency, so `scripts/test-add-portfolio-work.ts` runs it
 * against recorded resolve responses without the SDK.
 *
 * A link steps *Fetching* (the resolve endpoint) · *Reading* (media, the copy's images) · *Saving a
 * copy* (the clip's properties). A dropped file steps *Reading file* · *Kept*.
 */

/** Text properties a fetch may write. Role and Note are never fetched (0197). */
export const CLIP_TEXT_FIELDS = ['title', 'kind', 'outlet', 'datePublished', 'savedAt', 'width', 'height', 'duration'] as const
export type ClipTextField = (typeof CLIP_TEXT_FIELDS)[number]

export type ClipWrite = {
  text: Partial<Record<ClipTextField, string>>
  /** A data URL, as `createPost` writes `featureImage`. */
  image?: string
  file?: File
  /** The saved copy's html (0199). */
  copy?: string
}

/** The stored values of what a run may write. A file or an image reads as its stored value. */
export type ClipValues = {
  text: Partial<Record<ClipTextField, string>>
  image?: string
  file?: string
  copy?: string
}

/** A platform icon's PNG edge (0318); `helpers/platformIcons` renders at this size. */
export const PLATFORM_ICON_EDGE = 512

export type MediaFacts = { width?: number; height?: number; duration?: number }

export type AddWorkDeps = {
  /**
   * The resolve endpoint, or null when there is no signed-in session to call it with. Only a run the
   * author just started may `prompt`: a resume on a later load opens no sign-in by itself.
   */
  resolve: (url: string, options: { prompt: boolean }) => Promise<PortfolioResolveResponse | null>
  /** Bytes behind a media proxy path from resolve. */
  fetchMedia: (path: string) => Promise<Blob>
  write: (clipId: string, fields: ClipWrite) => Promise<void>
  /** What the clip holds now, to tell an edit made while the run was going. */
  read: (clipId: string) => Promise<ClipValues>
  /** Dimensions or duration where the platform can read them; `{}` where it can't. */
  measure: (blob: Blob, kind: FileKind) => Promise<MediaFacts>
  /**
   * The PNG of a link's platform icon (0318), or null when its host isn't in imprint's platform
   * list. Used when the probe can't read a listed host.
   */
  platformIcon: (url: string) => Promise<Blob | null>
  /** Drops images over the cap from a copy; returns the html and how many it dropped. */
  trimCopy: (html: string, maxBytes: number) => { html: string; dropped: number }
  now: () => string
  maxFileBytes: number
}

export type AddWorkInput =
  /** `copyOnly`: *Take copy again*, which writes the copy and `savedAt` and leaves the author's fields. */
  | { source: 'link'; clipId: string; url: string; copyOnly?: boolean }
  | { source: 'file'; clipId: string; file: File; kind: FileKind }

/** How a run ended. `saved`: a copy; `kept`: a dropped file; `linkOnly`: a player or video page, or a site (0210). */
export type AddWorkResult = 'saved' | 'kept' | 'linkOnly' | FetchOutcome

/* ------------------------------------------------------------------ reading */

/** `2025-06-03T08:00:00-04:00` → `2025-06-03`, the page's own day; Post.datePublished's shape. */
export function dateOnly(raw: string | undefined): string | undefined {
  const value = raw?.trim()
  if (!value) return undefined
  const day = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0]
  if (day) return day
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? undefined : new Date(ms).toISOString().slice(0, 10)
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`
}

function facts(measured: MediaFacts): ClipWrite['text'] {
  const text: ClipWrite['text'] = {}
  if (measured.width) text.width = String(Math.round(measured.width))
  if (measured.height) text.height = String(Math.round(measured.height))
  if (measured.duration && Number.isFinite(measured.duration)) {
    const total = Math.round(measured.duration)
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = String(total % 60).padStart(2, '0')
    text.duration = h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
  }
  return text
}

function fileName(url: string, contentType: string | undefined): string {
  let name = ''
  try {
    name = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() ?? '')
  } catch {
    // keep the fallback
  }
  if (name) return name
  return contentType === 'application/pdf' ? 'document.pdf' : 'file'
}

/** What a resolve response becomes on the clip, and how the row ends. */
export async function readResolved(
  url: string,
  resolved: PortfolioResolveResponse,
  deps: AddWorkDeps,
): Promise<{ write: ClipWrite; result: AddWorkResult; droppedImages: number }> {
  const text: ClipWrite['text'] = { kind: resolved.kind }
  if (resolved.title?.trim()) text.title = resolved.title.trim()
  if (resolved.outlet?.trim()) text.outlet = resolved.outlet.trim()
  const day = dateOnly(resolved.datePublished)
  if (day) text.datePublished = day
  const write: ClipWrite = { text }

  if (resolved.state === 'unreadable') {
    // A listed platform we can't read arrives with its icon, not initials (0318).
    try {
      const icon = await deps.platformIcon(url)
      if (icon) {
        write.image = await blobToDataUrl(icon)
        text.width = text.height = String(PLATFORM_ICON_EDGE)
      }
    } catch {
      // The row keeps the outlet's initials (0002).
    }
  }
  if (resolved.state !== 'ok') return { write, result: resolved.state, droppedImages: 0 }

  let droppedImages = 0
  let result: AddWorkResult = 'linkOnly'

  if (resolved.kind === 'page' && resolved.html?.trim()) {
    const trimmed = deps.trimCopy(resolved.html, deps.maxFileBytes)
    write.copy = trimmed.html
    droppedImages = trimmed.dropped
    result = 'saved'
  }

  if (resolved.kind === 'image' || resolved.kind === 'audio' || resolved.kind === 'document') {
    if (!resolved.fileUrl) {
      result = 'tooLarge'
    } else {
      const blob = await deps.fetchMedia(resolved.fileUrl)
      if (blob.size > deps.maxFileBytes) {
        result = 'tooLarge'
      } else {
        const typed = blob.type ? blob : new Blob([blob], { type: resolved.contentType ?? '' })
        if (resolved.kind === 'image') write.image = await blobToDataUrl(typed)
        else write.file = new File([typed], fileName(url, resolved.contentType), { type: typed.type })
        Object.assign(text, facts(await deps.measure(typed, resolved.kind)))
        result = 'saved'
      }
    }
  }

  if (resolved.imageUrl && !write.image) {
    try {
      const blob = await deps.fetchMedia(resolved.imageUrl)
      if (blob.size <= deps.maxFileBytes) {
        write.image = await blobToDataUrl(blob)
        // A site's own icon is kept square so the card contains it (0210, portfolioClipIsIcon).
        if (resolved.kind === 'site' && resolved.iconSize) {
          text.width = text.height = String(resolved.iconSize)
        }
      }
    } catch {
      // The row keeps the outlet's initials (0002).
    }
  }

  if (result === 'saved') text.savedAt = deps.now()
  return { write, result, droppedImages }
}

/** *Take copy again* (0199): only the copy, the kept file and when it was taken. */
export function copyOnlyWrite(write: ClipWrite, kind: PortfolioResolveResponse['kind']): ClipWrite {
  const out: ClipWrite = { text: {} }
  if (write.text.savedAt) out.text.savedAt = write.text.savedAt
  if (write.copy) out.copy = write.copy
  if (write.file) out.file = write.file
  if (kind === 'image' && write.image) out.image = write.image
  return out
}

/** A dropped file: image → `image`, PDF or audio → `file` (0197). No `savedAt`: it is the author's. */
export async function readDroppedFile(file: File, kind: FileKind, deps: AddWorkDeps): Promise<ClipWrite> {
  const text: ClipWrite['text'] = { kind, ...facts(await deps.measure(file, kind)) }
  if (kind === 'image') return { text, image: await blobToDataUrl(file) }
  return { text, file }
}

/**
 * *Change image* (0266): what a picked candidate writes on the clip, or `null` for *No image*. An
 * icon is kept square at its edge so the card contains it (0210, portfolioClipIsIcon); anything
 * else clears the size, as a page's image never had one. An image clip's size is its file's.
 */
export async function readPickedImage(
  picked: { candidate: Pick<PortfolioImageCandidate, 'icon' | 'width'>; blob: Blob } | null,
  kind: string,
): Promise<ClipWrite> {
  const text: ClipWrite['text'] = {}
  if (picked?.candidate.icon) {
    text.width = text.height = String(picked.candidate.width)
  } else if (kind !== 'image') {
    text.width = text.height = ''
  }
  return picked ? { text, image: await blobToDataUrl(picked.blob) } : { text }
}

/**
 * The candidate the probe would have chosen when the link was added (0197, 0210): the first preview
 * image, else, on a site, its manifest or apple-touch icon. -1 when it chose initials.
 */
export function probeChoiceIndex(candidates: readonly PortfolioImageCandidate[], kind: string): number {
  const preview = candidates.findIndex((c) => c.source === 'og:image' || c.source === 'twitter:image' || c.source === 'json-ld')
  if (preview >= 0 || kind !== 'site') return preview
  const manifest = candidates.findIndex((c) => c.source === 'manifest')
  return manifest >= 0 ? manifest : candidates.findIndex((c) => c.source === 'apple-touch-icon')
}

/* ------------------------------------------------------------------ the run */

/**
 * Keeps what changed since the run began: the author may have edited the clip while it was going,
 * perhaps a day ago. A field that moved off `before` and isn't already this value is left out. A
 * file reads back as a stored path, so one that moved at all is.
 */
export function keepEdits(write: ClipWrite, before: ClipValues, now: ClipValues): ClipWrite {
  const edited = (was: string | undefined, is: string | undefined, next?: string) =>
    (is ?? '') !== (was ?? '') && is !== next
  const text: ClipWrite['text'] = {}
  for (const [name, value] of Object.entries(write.text) as Array<[ClipTextField, string]>) {
    if (!edited(before.text[name], now.text[name], value)) text[name] = value
  }
  const out: ClipWrite = { text }
  if (write.image && !edited(before.image, now.image, write.image)) out.image = write.image
  if (write.file && !edited(before.file, now.file)) out.file = write.file
  if (write.copy && !edited(before.copy, now.copy, write.copy)) out.copy = write.copy
  return out
}

/** Proxy paths in a resolve response last ten minutes. */
const RESOLVED_MAX_AGE_MS = 10 * 60 * 1000

export type AddWorkOutput = { result: AddWorkResult; droppedImages: number }

export function createAddWorkRun(deps: AddWorkDeps): RunDefinition<AddWorkInput, AddWorkOutput> {
  return defineRun({
    kind: 'add-work',
    version: 1,
    async run(ctx, input: AddWorkInput): Promise<AddWorkOutput> {
      // After a reload the run can arrive before Seed does.
      await ctx.need('seed')
      const before = await ctx.step('baseline', { onResume: 'repeat' }, () => deps.read(input.clipId))

      let read: { write: ClipWrite; result: AddWorkResult; droppedImages: number }
      if (input.source === 'file') {
        const { file, kind } = input
        const write = await ctx.step('readFile', { onResume: 'repeat' }, () => readDroppedFile(file, kind, deps))
        read = { write, result: 'kept', droppedImages: 0 }
      } else {
        const { url, copyOnly } = input
        const resolved = await ctx.step('resolve', { onResume: 'repeat', maxAgeMs: RESOLVED_MAX_AGE_MS }, (step) =>
          deps.resolve(url, { prompt: step.attempt === 1 }),
        )
        if (!resolved) return { result: 'signedOut', droppedImages: 0 }
        read = await ctx.step('read', { onResume: 'repeat' }, async () => {
          const out = await readResolved(url, resolved, deps)
          return copyOnly ? { ...out, write: copyOnlyWrite(out.write, resolved.kind) } : out
        })
      }

      await ctx.step('save', { onResume: 'repeat' }, async () =>
        deps.write(input.clipId, keepEdits(read.write, before, await deps.read(input.clipId))),
      )
      return { result: read.result, droppedImages: read.droppedImages }
    },
  })
}

export type AddWorkStep = 'fetching' | 'reading' | 'savingCopy' | 'readingFile' | 'done'

/** The step a row names while its run is going. */
export function stepOf(run: Pick<RunRow, 'status' | 'currentStep' | 'input'>): AddWorkStep {
  if (run.status !== 'pending' && run.status !== 'running' && run.status !== 'waiting') return 'done'
  const source = (run.input as { source?: string } | undefined)?.source
  const key = run.currentStep?.key
  if (key === 'read') return 'reading'
  if (key === 'save') return source === 'file' ? 'readingFile' : 'savingCopy'
  return source === 'file' ? 'readingFile' : 'fetching'
}

/** How a run ended, for a row. A run that failed kept nothing new, whatever step it stopped at. */
export function resultOf(run: Pick<RunRow, 'status' | 'output'>): AddWorkOutput {
  if (run.status === 'completed' && run.output) return run.output as AddWorkOutput
  return { result: 'failed', droppedImages: 0 }
}

export const STEP_WORDS: Record<Exclude<AddWorkStep, 'done'>, string> = {
  fetching: 'Fetching',
  reading: 'Reading',
  savingCopy: 'Saving a copy',
  readingFile: 'Reading file',
}

/**
 * Add work as one Running card row (0262): a pasted list starts a run per link, and the rows say
 * which is which. Null when none is live and none ended in this page load.
 */
export function addWorkCardRun(runs: Array<RunRow & Partial<Pick<RunView, 'heldBy'>>>, loadedAt: number): CardRun | null {
  const shown = runs.filter(
    (run) => !run.dismissedAt && (stepOf(run) !== 'done' || run.updatedAt >= loadedAt),
  )
  if (shown.length === 0) return null
  const live = shown.filter((run) => stepOf(run) !== 'done')
  const base = {
    key: 'add-work',
    name: 'Add work',
    href: '/portfolios',
    needs: 'tab' as const,
    startedAt: Math.max(...shown.map((run) => run.createdAt)),
    // One row for every link: it's elsewhere only when no live link is this tab's.
    elsewhere: live.length > 0 && live.every((run) => run.heldBy === 'other-tab'),
  }
  if (live.length > 0) {
    return { ...base, phase: 'live', line: live.length === 1 ? '1 link left' : `${live.length} links left` }
  }
  const failed = shown.filter((run) => resultOf(run).result === 'failed').length
  if (failed > 0) return { ...base, phase: 'failed', line: failed === 1 ? 'Couldn’t save 1 link' : `Couldn’t save ${failed} links` }
  return { ...base, phase: 'done', line: shown.length === 1 ? 'Added' : `${shown.length} added` }
}
