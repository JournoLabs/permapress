import {
  applyMapping,
  type FieldMapping,
  type SourceNode,
  type TargetProperty,
} from '@seedprotocol/mapping'
import {
  readingTimeLabel,
  sanitizeHtml,
} from '@permapress/imprint'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import {
  derivedWellFor,
  publisherImageUrls,
  sourceUrl,
  stringProp,
  wellUrl,
} from '~/helpers/feedMapSources'
import {
  applySlugDerive,
  assembleStoredHtml,
  bodyHtmlFromSource,
  featureSrc,
  htmlIsAssemble,
  resolveBylineNames,
  type AssembleBlockId,
} from '~/helpers/feedMapDeriveAssemble'

export type SamplePreviewModel = {
  /** Stored `html` after sanitize only (0119 — no ingest strip). */
  storedHtml: string
  sampleUrl: string
  imagesAtPublisher: boolean
  read: string
  /** When set, toolbar says From {origin} (0116 extract preview). */
  fromOrigin?: string
  /** Head blocks assemble wrote ahead of body, in order (0127). Page typesets them (0154). */
  head?: AssembleBlockId[]
  /** The mapped bag after slug derive; absent on an extract preview. The plan reads it. */
  bag?: Record<string, unknown>
  /**
   * The post's head as the public page prints it (0298): from the mapped fields, whatever the
   * html row's transform. Absent on an extract preview.
   */
  post?: { title: string; summary: string; feature: string; byline: string[] }
}

export type SamplePreviewOverrides = {
  extractHtml?: string
  mediaProxyUrl?: string
}

function resolveHtml(
  sources: SourceNode[],
  mappings: FieldMapping[],
  bag: Record<string, unknown>,
  overrides?: SamplePreviewOverrides,
): string {
  if (overrides?.extractHtml?.trim()) return overrides.extractHtml
  const extract = mappings.find((m) => m.resolve === 'extract' && m.propertyName === 'html')
  const derived = extract ? derivedWellFor(extract, sources) : null
  const fromMeta = typeof derived?.meta?.extractHtml === 'string' ? derived.meta.extractHtml : ''
  if (fromMeta.trim()) return fromMeta
  if (htmlIsAssemble(mappings)) return bodyHtmlFromSource(mappings, sources, bag)
  return stringProp(bag, 'html')
}

function resolveSampleUrl(
  sources: SourceNode[],
  mappings: FieldMapping[],
  bag: Record<string, unknown>,
): string {
  const cited = stringProp(bag, 'importUrl')
  if (cited) return cited
  for (const m of mappings) {
    if (m.resolve !== 'extract' && m.resolve !== 'file') continue
    const url = wellUrl(m, sources)
    if (url) return url
  }
  return ''
}

/** Compose the mapped sample for Run test / deferred mapped guest (0115 / 0118 / 0119). */
export function composeSamplePreview(
  sources: SourceNode[],
  mappings: FieldMapping[],
  targets: TargetProperty[] = POST_FEED_MAP_TARGETS,
  overrides?: SamplePreviewOverrides,
): SamplePreviewModel {
  const bag = applySlugDerive(
    applyMapping(sources, mappings, targets) as Record<string, unknown>,
    mappings,
    sources,
  )
  let rawHtml = resolveHtml(sources, mappings, bag, overrides)
  let head: AssembleBlockId[] | undefined
  if (htmlIsAssemble(mappings) && !overrides?.extractHtml?.trim()) {
    const assembled = assembleStoredHtml({
      bodyHtml: rawHtml,
      bag,
      mappings,
      sources,
    })
    rawHtml = assembled.html
    head = assembled.head
  }
  const storedHtml = sanitizeHtml(rawHtml)
  const sampleUrl = resolveSampleUrl(sources, mappings, bag)

  return {
    storedHtml,
    sampleUrl,
    imagesAtPublisher: publisherImageUrls(rawHtml).length > 0,
    read: readingTimeLabel(rawHtml || stringProp(bag, 'summary') || stringProp(bag, 'title')),
    head,
    bag,
    post: {
      title: stringProp(bag, 'title'),
      summary: stringProp(bag, 'summary'),
      feature: featureSrc(bag, mappings, sources),
      byline: resolveBylineNames(mappings, sources),
    },
  }
}

const HEAD_TAG: Record<AssembleBlockId, string> = {
  headline: 'H1',
  dek: 'P',
  byline: 'P',
  feature: 'FIGURE',
  body: '',
}

/** The h-entry class assemble writes on each head block (0174). */
const HEAD_CLASS: [string, AssembleBlockId][] = [
  ['p-name', 'headline'],
  ['p-summary', 'dek'],
  ['p-author', 'byline'],
  ['dt-published', 'byline'],
  ['u-featured', 'feature'],
]

/** The head block a child of an h-entry `<header>` is, by the classes in it. */
function headBlockOf(el: Element): AssembleBlockId | undefined {
  for (const [cls, id] of HEAD_CLASS) {
    if (el.classList.contains(cls) || el.querySelector(`.${cls}`)) return id
  }
  return undefined
}

/**
 * Page typesetting for the archive (0154). Marks the head blocks so Imprint can set
 * them as the public head is set. An h-entry archive (0174) names its blocks by class;
 * the `<header>` is marked too, so the body after it gets the head's step. Otherwise —
 * a fragment from before 0174, or an extract — the leading blocks assemble wrote, or a
 * leading `<h1>`, are marked by tag. Returns markup for the guest only; the stored
 * string and the HTML view are unchanged (0119).
 */
export function typesetArchiveHead(html: string, head?: AssembleBlockId[]): string {
  if (!html.trim() || typeof DOMParser === 'undefined') return html
  const doc = new DOMParser().parseFromString(
    `<!doctype html><html><head></head><body>${html}</body></html>`,
    'text/html',
  )
  const entry = doc.body.firstElementChild
  if (entry?.tagName === 'ARTICLE' && entry.classList.contains('h-entry')) {
    const header = Array.from(entry.children).find((child) => child.tagName === 'HEADER')
    if (!header) return html
    let marked = 0
    for (const block of Array.from(header.children)) {
      const id = headBlockOf(block)
      if (!id) continue
      block.setAttribute('data-imprint-head', id)
      marked += 1
    }
    if (!marked) return html
    header.setAttribute('data-imprint-head', 'group')
    return doc.body.innerHTML
  }
  const nodes = Array.from(doc.body.children)
  const marks: AssembleBlockId[] = head?.length ? head : ['headline']
  let marked = 0
  for (const id of marks) {
    const node = nodes[marked]
    if (!node || node.tagName !== HEAD_TAG[id]) break
    node.setAttribute('data-imprint-head', id)
    marked += 1
  }
  return marked ? doc.body.innerHTML : html
}

/**
 * Compose a per-well extract guest (0116). Only that well’s HTML — no mapped bag.
 */
export function composeExtractPreview(source: SourceNode): SamplePreviewModel {
  const rawHtml =
    typeof source.meta?.extractHtml === 'string' ? source.meta.extractHtml : ''
  const storedHtml = sanitizeHtml(rawHtml)
  const sampleUrl = sourceUrl(source) || source.value || ''
  const from =
    typeof source.meta?.from === 'string' && source.meta.from.trim()
      ? source.meta.from.trim()
      : source.label.replace(/^page\s*·\s*/i, '').trim() || 'URL'

  return {
    storedHtml,
    sampleUrl,
    imagesAtPublisher: publisherImageUrls(rawHtml).length > 0,
    read: readingTimeLabel(rawHtml),
    fromOrigin: from,
  }
}
