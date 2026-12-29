import type { FieldMapping, SourceNode } from '@seedprotocol/mapping'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import { composeSamplePreview, type SamplePreviewModel } from '~/helpers/feedMapSamplePreview'
import { sampleItemTitle } from '~/helpers/feedMapResolve'
import { arweaveRows, FILE_PROPERTIES } from '~/helpers/arweaveRows'
import { stringProp, wellUrl } from '~/helpers/feedMapSources'
import { itemMatchesWhen, type PublishWhen } from '~/helpers/feedMapWhen'
import { ANSWER_LABEL, type TestAnswer } from '~/helpers/testAnswer'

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
  /** The server couldn't read or map this item. */
  failed?: boolean
  attestations: FeedMapTestPlanRow[]
  arweave: FeedMapTestPlanRow[]
  sampleXml: string | null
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
  /** What the server's dry run said of this item (0232). */
  answer?: TestAnswer
  /** Stand-ins the server's dry run would publish first (0251). */
  newStandIns?: string[]
}): FeedMapTestPlan {
  const titleHint = sampleItemTitle(input.sources)
  // Re-publish's tests don't check When on the server, so the browser's check stands beside its
  // answer. An item the server couldn't read is a failure whatever this copy of it says.
  const kind = input.answer?.kind
  if (kind === 'skip' || (kind !== 'fail' && !itemMatchesWhen(input.publishWhen, input.sources))) {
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
  if (kind === 'hold' || kind === 'fail') {
    const reason = input.answer?.reason
    return {
      title: titleHint,
      heading: 'Publish preview',
      summary: [`${ANSWER_LABEL[kind]}.`, reason?.trim()].filter(Boolean).join(' '),
      ...(kind === 'hold' ? { held: true } : { failed: true }),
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
    ...(input.newStandIns ?? []).map((name) => ({
      kind: 'Identity',
      detail: name,
      fact: 'new kept byline · would attest',
    })),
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

  const arweave = arweaveRows(
    preview.storedHtml,
    input.mappings.flatMap((mapping) => {
      const property = FILE_PROPERTIES.find((name) => name === mapping.propertyName)
      return property ? [{ property, url: mappedMediaUrl(mapping, input.sources, bag) }] : []
    }),
  )

  return {
    title,
    heading: 'Publish preview',
    summary: TEST_PLAN_SUMMARY,
    attestations,
    arweave,
    sampleXml: input.sampleXml?.trim() || null,
  }
}
