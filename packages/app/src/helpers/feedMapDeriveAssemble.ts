/**
 * Host-owned derive / assemble apply (0125–0127).
 * FieldMapper owns the resolve words and persist keys; slugify / named-block HTML stay here.
 */

import { assembleArchive, formatArchiveDate, slugify, type ArchiveHead } from '@permapress/imprint'
import { lookupKey, type DeriveSpec, type FieldMapping, type SourceNode } from '@seedprotocol/mapping'
import { lookupEntriesOf } from '~/helpers/feedMapLookup'
import { sourceUrl, stringProp } from '~/helpers/feedMapSources'

export const ASSEMBLE_BLOCK_IDS = [
  'headline',
  'dek',
  'byline',
  'feature',
  'body',
] as const

export type AssembleBlockId = (typeof ASSEMBLE_BLOCK_IDS)[number]

export type AssembleSpec = {
  blocks: AssembleBlockId[]
}

export type { DeriveSpec }

const BLOCK_SET = new Set<string>(ASSEMBLE_BLOCK_IDS)

export function isAssembleBlockId(value: string): value is AssembleBlockId {
  return BLOCK_SET.has(value)
}

export function isDeriveOnly(mapping: FieldMapping): boolean {
  return (
    mapping.propertyName === 'slug' &&
    mapping.resolve === 'derive' &&
    !mapping.sourceId
  )
}

export function parseDerive(raw: unknown): DeriveSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const row = raw as Record<string, unknown>
  if (typeof row.from !== 'string') return undefined
  const from = row.from.trim()
  if (!from) return undefined
  const spec: DeriveSpec = { from }
  if (row.fallback === true) spec.fallback = true
  return spec
}

export function parseAssemble(raw: unknown): AssembleSpec | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const blocks = (raw as { blocks?: unknown }).blocks
  if (!Array.isArray(blocks)) return undefined
  const out: AssembleBlockId[] = []
  const seen = new Set<AssembleBlockId>()
  for (const item of blocks) {
    if (typeof item !== 'string' || !isAssembleBlockId(item) || seen.has(item)) continue
    seen.add(item)
    out.push(item)
  }
  if (!out.includes('body')) out.push('body')
  return { blocks: out }
}

export function deriveOnlySlugMapping(): FieldMapping {
  return {
    propertyName: 'slug',
    resolve: 'derive',
    derive: { from: 'title', fallback: true },
  }
}

/** After package autoMap: derive-only when slug is missing; fallback when a source exists. */
export function ensureSlugDerive(mappings: FieldMapping[]): FieldMapping[] {
  const slug = mappings.find((mapping) => mapping.propertyName === 'slug')
  if (!slug) return [...mappings, deriveOnlySlugMapping()]
  if (slug.sourceId && !slug.derive) {
    return mappings.map((mapping) =>
      mapping.propertyName === 'slug'
        ? { ...mapping, derive: { from: 'title', fallback: true } }
        : mapping,
    )
  }
  return mappings
}

/**
 * Host onChange hygiene: fill missing derive spec, overwrite derive→copy when a
 * slug source is mapped, and seed default assemble blocks the first time.
 */
export function hygieneFeedMappings(next: FieldMapping[]): FieldMapping[] {
  return next.map((mapping) => {
    if (mapping.propertyName === 'slug') {
      if (mapping.sourceId && mapping.resolve === 'derive') {
        const { resolve: _resolve, ...rest } = mapping
        return {
          ...rest,
          derive: mapping.derive ?? { from: 'title', fallback: true },
        }
      }
      if (mapping.resolve === 'derive' && !mapping.derive) {
        return { ...mapping, derive: { from: 'title', fallback: true } }
      }
      return mapping
    }
    if (
      mapping.propertyName === 'html' &&
      mapping.resolve === 'assemble' &&
      (!mapping.assemble?.blocks || mapping.assemble.blocks.length === 0)
    ) {
      return { ...mapping, assemble: { blocks: defaultAssembleBlocks(next) } }
    }
    return mapping
  })
}

export function setAssembleBlocks(
  mappings: FieldMapping[],
  blocks: AssembleBlockId[],
): FieldMapping[] {
  const nextBlocks = blocks.includes('body') ? blocks : [...blocks, 'body']
  return mappings.map((mapping) => {
    if (mapping.propertyName !== 'html' || mapping.resolve !== 'assemble') return mapping
    return { ...mapping, assemble: { blocks: nextBlocks } }
  })
}

export function toggleAssembleBlock(
  mappings: FieldMapping[],
  id: AssembleBlockId,
): FieldMapping[] {
  if (id === 'body') return mappings
  const html = mappings.find((mapping) => mapping.propertyName === 'html')
  const current =
    parseAssemble({ blocks: html?.assemble?.blocks })?.blocks ??
    defaultAssembleBlocks(mappings)
  const on = current.includes(id)
  const next = on ? current.filter((block) => block !== id) : [...current, id]
  return setAssembleBlocks(mappings, orderedAssembleBlocks(next))
}

export function orderedAssembleBlocks(blocks: readonly string[]): AssembleBlockId[] {
  return ASSEMBLE_BLOCK_IDS.filter((id) => blocks.includes(id) || id === 'body')
}

export function defaultAssembleBlocks(mappings: FieldMapping[]): AssembleBlockId[] {
  const blocks: AssembleBlockId[] = ['headline']
  if (mappings.some((mapping) => mapping.propertyName === 'summary' && mapping.sourceId)) {
    blocks.push('dek')
  }
  if (
    mappings.some(
      (mapping) =>
        (mapping.propertyName === 'authors' || mapping.propertyName === 'datePublished') &&
        mapping.sourceId,
    )
  ) {
    blocks.push('byline')
  }
  blocks.push('body')
  return blocks
}

export function slugFact(mapping: FieldMapping | undefined): string {
  if (!mapping || isDeriveOnly(mapping) || mapping.resolve === 'derive') {
    return mapping?.sourceId
      ? 'From title. The mapped source is ignored.'
      : 'From title. The feed has no slug.'
  }
  return 'If empty, from title.'
}

export function sourceValue(sources: SourceNode[], sourceId: string | undefined): string {
  if (!sourceId) return ''
  return sources.find((source) => source.id === sourceId)?.value.trim() ?? ''
}

export function applySlugDerive(
  bag: Record<string, unknown>,
  mappings: FieldMapping[],
  sources: SourceNode[],
): Record<string, unknown> {
  const slugMap = mappings.find((mapping) => mapping.propertyName === 'slug')
  const fromTitle = slugify(stringProp(bag, 'title'))
  if (!slugMap) return bag
  if (slugMap.resolve === 'derive') {
    return { ...bag, slug: fromTitle }
  }
  const mapped = sourceValue(sources, slugMap.sourceId)
  if (mapped) return { ...bag, slug: mapped }
  if (slugMap.derive?.fallback !== false) return { ...bag, slug: fromTitle }
  return bag
}

export { formatArchiveDate }

/**
 * This item's author as the byline prints it: the authors entry that names it, else the item's
 * own value. Never the row's other entries. permapress-api's `byline_names` is the same rule.
 */
export function resolveBylineNames(mappings: FieldMapping[], sources: SourceNode[]): string[] {
  const authorsMap = mappings.find((mapping) => mapping.propertyName === 'authors')
  const fromSource = sourceValue(sources, authorsMap?.sourceId)
  if (!fromSource) return []
  const key = lookupKey(fromSource)
  const entry = lookupEntriesOf(authorsMap).find((e) => lookupKey(e.value) === key)
  return [entry?.value.trim() || fromSource]
}

export function bylineSentence(
  names: string[],
  datePublished: string,
): string {
  const date = formatArchiveDate(datePublished)
  const who = names.join(', ')
  if (who && date) return `${who} · ${date}`
  return who || date
}

/** The feature image's URL: the mapped origin's, else the bag's. */
export function featureSrc(
  bag: Record<string, unknown>,
  mappings: FieldMapping[],
  sources: SourceNode[],
): string {
  const mapped = mappings.find((mapping) => mapping.propertyName === 'featureImage')
  const origin = mapped?.sourceId
    ? sources.find((source) => source.id === mapped.sourceId)
    : undefined
  const fromOrigin = origin ? sourceUrl(origin) : null
  if (fromOrigin) return fromOrigin
  const bagValue = bag.featureImage
  if (typeof bagValue === 'string' && bagValue.trim()) return bagValue.trim()
  if (bagValue && typeof bagValue === 'object') {
    const url = (bagValue as { url?: unknown }).url
    if (typeof url === 'string' && url.trim()) return url.trim()
  }
  return ''
}

export type AssembleResult = {
  html: string
  omitted: string[]
  /** Head blocks written ahead of body, in order. Lets Page typeset them (0154). */
  head: AssembleBlockId[]
  /**
   * What `assembleArchive` was given. Auto-publish sends the same to feed-ingest's
   * `/archive` (0177); the parity fixture pins that the server builds it the same way.
   */
  archiveInput: { head: ArchiveHead; body: string }
}

export function assembleStoredHtml(input: {
  bodyHtml: string
  bag: Record<string, unknown>
  mappings: FieldMapping[]
  sources: SourceNode[]
}): AssembleResult {
  const htmlMap = input.mappings.find((mapping) => mapping.propertyName === 'html')
  const blocks = orderedAssembleBlocks(
    htmlMap?.assemble?.blocks ?? defaultAssembleBlocks(input.mappings),
  )
  const omitted: string[] = []
  const archiveHead: ArchiveHead = {}
  const head: AssembleBlockId[] = []
  let body = ''

  for (const id of blocks) {
    if (id === 'headline') {
      const title = stringProp(input.bag, 'title')
      if (!title) {
        omitted.push('Headline omitted on this sample.')
        continue
      }
      archiveHead.title = title
      head.push('headline')
      continue
    }
    if (id === 'dek') {
      const summary = stringProp(input.bag, 'summary')
      if (!summary) {
        omitted.push('Dek omitted on this sample.')
        continue
      }
      archiveHead.summary = summary
      head.push('dek')
      continue
    }
    if (id === 'byline') {
      const authors = resolveBylineNames(input.mappings, input.sources)
      const datePublished =
        stringProp(input.bag, 'datePublished') ||
        sourceValue(
          input.sources,
          input.mappings.find((mapping) => mapping.propertyName === 'datePublished')?.sourceId,
        )
      if (!bylineSentence(authors, datePublished)) {
        omitted.push('Byline omitted on this sample.')
        continue
      }
      if (authors.length) archiveHead.authors = authors
      if (datePublished) archiveHead.datePublished = datePublished
      head.push('byline')
      continue
    }
    if (id === 'feature') {
      const src = featureSrc(input.bag, input.mappings, input.sources)
      if (!src) {
        omitted.push('Feature omitted on this sample.')
        continue
      }
      archiveHead.featureImage = src
      head.push('feature')
      continue
    }
    if (id === 'body') body = input.bodyHtml
  }

  return {
    html: assembleArchive(archiveHead, body),
    omitted,
    head,
    archiveInput: { head: archiveHead, body },
  }
}

export function htmlIsAssemble(mappings: FieldMapping[]): boolean {
  return mappings.some(
    (mapping) => mapping.propertyName === 'html' && mapping.resolve === 'assemble',
  )
}

export function bodyHtmlFromSource(
  mappings: FieldMapping[],
  sources: SourceNode[],
  bag: Record<string, unknown>,
): string {
  const htmlMap = mappings.find((mapping) => mapping.propertyName === 'html')
  if (htmlMap?.sourceId) {
    const fromSource = sourceValue(sources, htmlMap.sourceId)
    if (fromSource) return fromSource
  }
  return stringProp(bag, 'html')
}
