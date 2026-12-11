import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import { composeSamplePreview, type SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import {
  isPublisherHttpUrl,
  publisherImageUrls,
  stringProp,
  wellUrl,
} from '~/helpers/feedMapSources'
import { itemMatchesWhen, type PublishWhen } from '~/helpers/feedMapWhen'

export type SampleGuestMode = 'test' | 'extract'
export type SampleGuestView = 'plan' | 'page' | 'html' | 'sample'

export const TEST_GUEST_VIEWS: SampleGuestView[] = ['plan', 'page', 'html', 'sample']
export const EXTRACT_GUEST_VIEWS: SampleGuestView[] = ['page', 'html']

export function sampleGuestViews(mode: SampleGuestMode): SampleGuestView[] {
  return mode === 'test' ? TEST_GUEST_VIEWS : EXTRACT_GUEST_VIEWS
}

/**
 * Serialized RSS `item` or Atom `entry` at `index` (document order).
 * Prefers `item` when any exist so Atom entries in the same doc are not mixed in.
 */
export function itemXmlFromFeed(xmlText: string, index: number): string | null {
  if (!xmlText.trim() || index < 0) return null
  if (typeof DOMParser === 'undefined') return null
  const parser = new DOMParser()
  const doc = parser.parseFromString(xmlText, 'text/xml')
  const items = doc.querySelectorAll('item')
  const nodes = items.length > 0 ? items : doc.querySelectorAll('entry')
  const el = nodes[index]
  if (!el) return null
  try {
    const xml = new XMLSerializer().serializeToString(el).trim()
    return xml || null
  } catch {
    return null
  }
}

export type FeedMapTestPlanRow = {
  kind: string
  detail: string
  fact: string
}

export type FeedMapTestPlan = {
  title: string
  heading: string
  summary: string
  skipped?: boolean
  /** The server's dry run would hold this item (0232). */
  held?: boolean
  attestations: FeedMapTestPlanRow[]
  arweave: FeedMapTestPlanRow[]
  sampleXml: string | null
}

const FILE_PROPERTIES = ['featureImage', 'audio', 'video'] as const

function filenameFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname
    const last = path.split('/').filter(Boolean).pop()
    return last ? decodeURIComponent(last) : url
  } catch {
    return url
  }
}

function formatObservedBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return `${Math.round(bytes / 1024)} KB`
}

function htmlByteLength(html: string): number {
  return new TextEncoder().encode(html).length
}

function mappedMediaUrl(
  mapping: FieldMapping,
  sources: SourceNode[],
  bag: Record<string, unknown>,
): string {
  const fromBag = stringProp(bag, mapping.propertyName)
  if (fromBag && /^https?:\/\//i.test(fromBag)) return fromBag
  return (
    wellUrl(mapping, sources) ||
    sources.find((source) => source.id === mapping.sourceId)?.value.trim() ||
    ''
  )
}

/**
 * No counts: Seed attests each property and each storage seed too, and the app can't see that
 * graph yet, so a number here would be one the product didn't observe (0236).
 */
export const TEST_PLAN_SUMMARY =
  'Would write the attestations and Arweave transactions below for this item.'

export function composeFeedMapTestPlan(input: {
  sources: SourceNode[]
  mappings: FieldMapping[]
  sampleXml?: string | null
  publishWhen?: PublishWhen | null
  /** The Page view's model for the same sample and map, so the plan doesn't map it again. */
  preview?: SamplePreviewModel
  /** The held sentence when the server's dry run of this item held it (0232). */
  held?: string | null
}): FeedMapTestPlan {
  const titleHint = sampleItemTitle(input.sources)
  if (!itemMatchesWhen(input.publishWhen, input.sources)) {
    return {
      title: titleHint,
      heading: 'Publish preview',
      summary: 'Would skip.',
      skipped: true,
      attestations: [],
      arweave: [],
      sampleXml: input.sampleXml?.trim() || null,
    }
  }
  if (input.held != null) {
    return {
      title: titleHint,
      heading: 'Publish preview',
      summary: input.held.trim() ? `Would hold. ${input.held.trim()}` : 'Would hold.',
      held: true,
      attestations: [],
      arweave: [],
      sampleXml: input.sampleXml?.trim() || null,
    }
  }
  const preview =
    input.preview?.bag
      ? input.preview
      : composeSamplePreview(input.sources, input.mappings, POST_FEED_MAP_TARGETS)
  const bag = preview.bag ?? {}
  const title =
    stringProp(bag, 'title') || sampleItemTitle(input.sources)

  const attestations: FeedMapTestPlanRow[] = [
    {
      kind: 'Post',
      detail: title,
      fact: 'new seed · would attest',
    },
    {
      kind: 'Version',
      detail: 'This snapshot of that post',
      fact: 'would attest',
    },
  ]

  const arweave: FeedMapTestPlanRow[] = []
  const seenUrls = new Set<string>()

  if (preview.storedHtml) {
    const bytes = htmlByteLength(preview.storedHtml)
    arweave.push({
      kind: 'html',
      detail: `Stored field after sanitize · ${formatObservedBytes(bytes)}`,
      fact: 'would upload',
    })
  }

  for (const mapping of input.mappings) {
    if (!FILE_PROPERTIES.includes(mapping.propertyName as (typeof FILE_PROPERTIES)[number])) {
      continue
    }
    const url = mappedMediaUrl(mapping, input.sources, bag)
    if (!url || seenUrls.has(url)) continue
    seenUrls.add(url)
    const name = filenameFromUrl(url)
    const atPublisher = isPublisherHttpUrl(url)
    arweave.push({
      kind: mapping.propertyName,
      detail: atPublisher ? `${name} · still at the publisher` : name,
      fact: 'would upload',
    })
  }

  for (const src of publisherImageUrls(preview.storedHtml)) {
    if (seenUrls.has(src)) continue
    seenUrls.add(src)
    arweave.push({
      kind: 'inline image',
      detail: `${filenameFromUrl(src)} · still at the publisher`,
      fact: 'would upload',
    })
  }

  return {
    title,
    heading: 'Publish preview',
    summary: TEST_PLAN_SUMMARY,
    attestations,
    arweave,
    sampleXml: input.sampleXml?.trim() || null,
  }
}
