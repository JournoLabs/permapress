import {
  autoMap,
  resolvedSourceId,
  type FieldMapping,
  type SourceNode,
  type TargetProperty,
} from '@seedprotocol/mapping'
import type { FeedResolveResponse } from '~/helpers/autoPublishApi'
import { ensureSlugDerive, hygieneFeedMappings } from '~/helpers/feedMapDeriveAssemble'
import { sourceLabel, sourceUrl } from '~/helpers/feedMapSources'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'

export type ResolveFact = {
  kind: 'unknown' | 'failed'
  message: string
  sourceId?: string
}

function fieldLabel(source: SourceNode): string {
  return source.label || sourceLabel(source.id)
}

/**
 * Base (non-resolved) URL-shaped sources to probe after Load sample.
 * Dedupes by URL; prefers link / enclosure / media before other http values.
 */
export function urlShapedBaseSources(sources: SourceNode[]): SourceNode[] {
  const base = sources.filter((s) => s.kind !== 'resolved')
  const byUrl = new Map<string, SourceNode>()
  const ordered: SourceNode[] = []

  const prefer = (source: SourceNode) => {
    const url = sourceUrl(source)
    if (!url) return
    if (byUrl.has(url)) return
    byUrl.set(url, source)
    ordered.push(source)
  }

  const orderKeys = [
    'link',
    'enclosure',
    'media:content',
    'mediacontent',
    'media:thumbnail',
    'mediathumbnail',
    'guid',
  ]
  for (const key of orderKeys) {
    for (const source of base) {
      const label = fieldLabel(source).toLowerCase()
      if (label === key || label.startsWith(`${key}[`)) prefer(source)
    }
  }
  for (const source of base) prefer(source)
  return ordered
}

/**
 * After host resolve, enrich package `@extract` / `@file` nodes with preview meta.
 * Drops mismatched job candidates (e.g. @file when URL is html) and records facts.
 */
export function enrichResolvedSources(
  sources: SourceNode[],
  originId: string,
  resolved: FeedResolveResponse,
): { sources: SourceNode[]; facts: ResolveFact[] } {
  const facts: ResolveFact[] = []
  const mediaClass = resolved.class

  if (mediaClass === 'unknown' || resolved.error) {
    facts.push({
      kind: resolved.error ? 'failed' : 'unknown',
      message: resolved.error || 'Could not tell what this URL is.',
      sourceId: originId,
    })
    return {
      sources: sources.filter(
        (s) =>
          s.id !== resolvedSourceId(originId, 'extract') &&
          s.id !== resolvedSourceId(originId, 'file'),
      ),
      facts,
    }
  }

  const next = sources
    .map((source) => {
      if (source.kind !== 'resolved') return source
      if (source.meta?.originId !== originId) return source

      if (source.meta.resolve === 'extract') {
        if (mediaClass !== 'html') return null
        const sample =
          typeof resolved.extractHtml === 'string'
            ? resolved.extractHtml
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
            : ''
        const origin = sources.find((s) => s.id === originId)
        const originName = origin ? fieldLabel(origin) : sourceLabel(originId)
        return {
          ...source,
          label: 'page',
          subtitle: originName,
          value: sample.slice(0, 160) || source.value,
          meta: {
            ...source.meta,
            class: 'html',
            contentType: resolved.contentType,
            extractHtml: resolved.extractHtml,
            url: sourceUrl(source) ?? source.value,
            from: originName,
          },
        }
      }

      if (source.meta.resolve === 'file') {
        if (mediaClass === 'html') return null
        const classLabel =
          mediaClass === 'image'
            ? 'image'
            : mediaClass === 'audio'
              ? 'audio'
              : mediaClass === 'video'
                ? 'video'
                : 'file'
        const origin = sources.find((s) => s.id === originId)
        const originName = origin ? fieldLabel(origin) : sourceLabel(originId)
        return {
          ...source,
          label: classLabel,
          subtitle: originName,
          value:
            resolved.contentType ||
            source.value.split('/').pop() ||
            classLabel,
          meta: {
            ...source.meta,
            class: mediaClass,
            contentType: resolved.contentType,
            mediaProxyUrl: resolved.mediaProxyUrl,
            durationSec: resolved.durationSec,
            width: resolved.width,
            height: resolved.height,
            url: sourceUrl(source) ?? source.value,
            from: originName,
          },
        }
      }
      return source
    })
    .filter((s): s is SourceNode => s != null)

  return { sources: next, facts }
}

/** The item's own date, as the server fills it (0259). Package autoMap pairs neither name. */
function ensureDatePublishedMapping(
  mappings: FieldMapping[],
  sources: SourceNode[],
  targets: TargetProperty[],
): FieldMapping[] {
  if (!targets.some((t) => t.name === 'datePublished')) return mappings
  if (mappings.some((m) => m.propertyName === 'datePublished')) return mappings
  const source =
    sources.find((s) => s.id === 'rss-isoDate') ?? sources.find((s) => s.id === 'rss-pubDate')
  return source ? [...mappings, { sourceId: source.id, propertyName: 'datePublished' }] : mappings
}

/** Package autoMap, then the item's date, then importUrl citation, then slug from title when unmapped. */
export function autoMapFeed(
  sources: SourceNode[],
  targets: TargetProperty[],
): FieldMapping[] {
  const mapped = ensureDatePublishedMapping(autoMap(sources, targets), sources, targets)
  return ensureSlugDerive(ensureImportUrlMapping(mapped, sources).mappings)
}

/**
 * The map for a loaded or switched sample: the author's kept map as it stands, else a new one
 * from `autoMapFeed`. A kept map never gets importUrl back: the author may have removed it, and
 * `applyHostMappingChange` cites it when they choose a new resolve pair.
 */
export function sampleItemMappings(
  origins: SourceNode[],
  opts?: { keepMappings?: boolean; existingMappings?: FieldMapping[] },
): FieldMapping[] {
  const kept = opts?.keepMappings ? (opts.existingMappings ?? []) : []
  return kept.length > 0 ? kept : autoMapFeed(origins, POST_FEED_MAP_TARGETS)
}

const RESOLVE_IMPORT_PROPS = new Set(['html', 'featureImage', 'audio', 'video'])

function isResolveImportPair(mapping: FieldMapping): boolean {
  return (
    (mapping.resolve === 'extract' || mapping.resolve === 'file') &&
    RESOLVE_IMPORT_PROPS.has(mapping.propertyName)
  )
}

/**
 * Host onChange: hygiene, and only auto-cite importUrl when a resolve pair
 * is newly chosen (0113). Do not re-add importUrl after the user removes it.
 */
export function applyHostMappingChange(
  prev: FieldMapping[],
  next: FieldMapping[],
  sources: SourceNode[],
): { mappings: FieldMapping[]; note: string | null } {
  const prevNames = new Set(prev.map((mapping) => mapping.propertyName))
  const hygiened = hygieneFeedMappings(next)
  const hygienedNames = new Set(hygiened.map((mapping) => mapping.propertyName))
  const userRemovedImport =
    prevNames.has('importUrl') && !hygienedNames.has('importUrl')
  const addedResolve = hygiened.some((mapping) => {
    if (!isResolveImportPair(mapping)) return false
    const before = prev.find((row) => row.propertyName === mapping.propertyName)
    return (
      !before ||
      before.resolve !== mapping.resolve ||
      before.sourceId !== mapping.sourceId
    )
  })
  if (userRemovedImport || !addedResolve) {
    return { mappings: hygiened, note: null }
  }
  return ensureImportUrlMapping(hygiened, sources)
}

/** When an extract/file pair lands on body/media and importUrl is empty, map the origin URL. */
export function ensureImportUrlMapping(
  mappings: FieldMapping[],
  sources: SourceNode[],
): { mappings: FieldMapping[]; note: string | null } {
  const hasImport = mappings.some((m) => m.propertyName === 'importUrl')
  if (hasImport) return { mappings, note: null }

  const resolvePair = mappings.find(
    (m) =>
      (m.resolve === 'extract' || m.resolve === 'file') &&
      ['html', 'featureImage', 'audio', 'video'].includes(m.propertyName),
  )
  if (!resolvePair) return { mappings, note: null }

  const origin = sources.find((s) => s.id === resolvePair.sourceId)
  if (!origin || origin.kind === 'resolved') return { mappings, note: null }

  return {
    mappings: [...mappings, { sourceId: origin.id, propertyName: 'importUrl' }],
    note: `Also mapping ${fieldLabel(origin)} → importUrl as the citation.`,
  }
}

/** Title for a feed item’s source list (rss-title / title label). */
export function sampleItemTitle(itemSources: SourceNode[]): string {
  const title =
    itemSources.find((s) => s.id === 'rss-title' || s.label.toLowerCase() === 'title')
      ?.value.trim() ?? ''
  return title || 'Untitled'
}

/**
 * Facts when the current map references origins missing on this sample item.
 */
export function mappingGapFacts(
  mappings: FieldMapping[],
  sources: SourceNode[],
): string[] {
  const ids = new Set(sources.map((s) => s.id))
  const facts: string[] = []
  const seen = new Set<string>()
  for (const m of mappings) {
    if (!m.sourceId || ids.has(m.sourceId)) continue
    if (seen.has(m.sourceId)) continue
    seen.add(m.sourceId)
    const name = sourceLabel(m.sourceId)
    facts.push(`This item has no ${name}.`)
  }
  return facts
}
