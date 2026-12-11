import { resolvedSourceId, type FieldMapping, type SourceNode } from '@seedprotocol/mapping'

/** A bag value as trimmed text; anything that isn't a string is ''. */
export function stringProp(bag: Record<string, unknown>, key: string): string {
  const value = bag[key]
  return typeof value === 'string' ? value.trim() : ''
}

/** A source's field name without the `rss-` prefix the RSS reader gives every id. */
export function sourceLabel(id: string): string {
  return id.replace(/^rss-/, '')
}

/** The URL a source carries: its meta url, else a value that is one. */
export function sourceUrl(source: SourceNode): string | null {
  if (typeof source.meta?.url === 'string' && source.meta.url.trim()) {
    return source.meta.url.trim()
  }
  const v = source.value.trim()
  if (/^https?:\/\//i.test(v)) return v
  return null
}

/**
 * The derived `{origin}@{job}` well an extract or file edge reads, matched by id or by its
 * meta (`originId`, `resolve`); null when enrich hasn't made one. Mapping's own
 * `resolveMappingSource` prefers the origin, which is why the host keeps this.
 */
export function derivedWellFor(mapping: FieldMapping, sources: SourceNode[]): SourceNode | null {
  if (mapping.resolve !== 'extract' && mapping.resolve !== 'file') return null
  if (!mapping.sourceId) return null
  const derivedId = resolvedSourceId(mapping.sourceId, mapping.resolve)
  return (
    sources.find((s) => s.id === derivedId) ??
    sources.find(
      (s) =>
        s.kind === 'resolved' &&
        s.meta?.originId === mapping.sourceId &&
        s.meta?.resolve === mapping.resolve,
    ) ??
    null
  )
}

/** The well an extract or file edge reads: the derived one, else its origin. */
export function wellFor(mapping: FieldMapping, sources: SourceNode[]): SourceNode | null {
  if (mapping.resolve !== 'extract' && mapping.resolve !== 'file') return null
  if (!mapping.sourceId) return null
  return derivedWellFor(mapping, sources) ?? sources.find((s) => s.id === mapping.sourceId) ?? null
}

/** The URL behind an edge: the derived well's, else the origin's. */
export function wellUrl(mapping: FieldMapping, sources: SourceNode[]): string {
  const derived = derivedWellFor(mapping, sources)
  const fromDerived = derived ? sourceUrl(derived) : null
  if (fromDerived) return fromDerived
  const origin = mapping.sourceId ? sources.find((s) => s.id === mapping.sourceId) : undefined
  return (origin && sourceUrl(origin)) || ''
}

/** An http(s) URL still at the publisher: not Arweave, not our media proxy. */
export function isPublisherHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    if (parsed.hostname === 'arweave.net' || parsed.hostname.endsWith('.arweave.net')) {
      return false
    }
    if (parsed.pathname.includes('/api/auto-publish/resolve-media/')) return false
    return true
  } catch {
    return false
  }
}

/** Each `<img src>` in the html that is still at the publisher, once, in order. */
export function publisherImageUrls(html: string): string[] {
  const found: string[] = []
  const seen = new Set<string>()
  const re = /<img\b[^>]*\bsrc=["']([^"']+)["']/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(html))) {
    const src = match[1]?.trim() ?? ''
    if (!src || seen.has(src) || !isPublisherHttpUrl(src)) continue
    seen.add(src)
    found.push(src)
  }
  return found
}
