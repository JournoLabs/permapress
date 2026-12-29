import { useCallback, useEffect, useRef, useState } from 'react'
import {
  buildResolvedSourceNodes,
  rssItemToSources,
  rssXmlToSources,
  type FieldMapping,
  type SourceNode,
} from '@seedprotocol/mapping'
import { previewFeed, resolveFeedUrl } from '~/helpers/autoPublishApi'
import { getSample } from '~/helpers/republishApi'
import {
  enrichResolvedSources,
  mappingGapFacts,
  sampleItemMappings,
  sampleItemTitle,
  urlShapedBaseSources,
  type ResolveFact,
} from '~/helpers/feedMapResolve'
import { sourceUrl } from '~/helpers/feedMapSources'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import { useLatestCallback } from '~/hooks/useLatestCallback'

/** The status note for a sample: which item it is, then what enrich and the map found. */
function sampleNote(
  items: SourceNode[][],
  index: number,
  result: { facts: ResolveFact[]; gaps: string[] },
  channelNote?: string,
): string {
  const title = sampleItemTitle(items[index] ?? [])
  return [
    channelNote,
    items.length > 1 ? `Sample · ${title} · ${index + 1} of ${items.length}.` : `Sample · ${title}.`,
    ...result.facts.map((f) => f.message),
    ...result.gaps,
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * The feed and its sample: the feed URL field, the items, the chosen sample and its sources
 * with their resolved wells (0116). Loading or switching the sample maps it: Auto-map for a new
 * feed, the current map otherwise, handed to `onSampleMapped` with the guest to clear.
 */
export function useFeedSample({
  getMappings,
  onSampleMapped,
  status: { busy, setError, setStatusNote, withSession },
}: {
  /** The map as last written. */
  getMappings: () => FieldMapping[]
  /** The sample changed. `mappings` is the map to use with it; undefined keeps the current one. */
  onSampleMapped: (mappings: FieldMapping[] | undefined) => void
  status: Pick<FeedMapStatus, 'busy' | 'setError' | 'setStatusNote' | 'withSession'>
}) {
  const [feedUrl, setFeedUrl] = useState('')
  const [feedItems, setFeedItems] = useState<SourceNode[][]>([])
  const [feedXml, setFeedXml] = useState('')
  /** The address `feedItems` were read from; the field can have been edited since. */
  const [loadedUrl, setLoadedUrl] = useState('')
  const [channelTitle, setChannelTitle] = useState<string | null>(null)
  const [sampleIndex, setSampleIndex] = useState(0)
  /** Another item was picked and `sources` is still the last one's. */
  const [switching, setSwitching] = useState(false)
  const [samplePickerOpen, setSamplePickerOpen] = useState(false)
  const [sources, setSources] = useState<SourceNode[]>([])
  const sourcesRef = useRef(sources)
  sourcesRef.current = sources
  const [resolveFacts, setResolveFacts] = useState<ResolveFact[]>([])
  /**
   * The address the current map was made for or saved with: Load sample keeps the map for it, and
   * maps any other address afresh. Empty when the map belongs to no address.
   */
  const mapUrlRef = useRef('')
  /**
   * A pipeline with no feed takes its sample from its Re-publish's posts (plan 4): one post at a
   * time, `index` of `count` in the server's order.
   */
  const [republishSample, setRepublishSample] = useState<{
    migrationId: number
    index: number
    count: number
    candidateId: number
  } | null>(null)

  /** The map on the page was saved with this address, whether or not its sample ever loads. */
  const keepMapFor = useCallback((url: string) => {
    mapUrlRef.current = url.trim()
  }, [])

  /** How many times the sample was reset, so what loads one by itself knows to do it again. */
  const [resets, setResets] = useState(0)
  /** loadPipeline starts from no sample. */
  const reset = useCallback(() => {
    setResets((n) => n + 1)
    setRepublishSample(null)
    setSources([])
    setFeedItems([])
    setFeedXml('')
    setLoadedUrl('')
    setChannelTitle(null)
    setSampleIndex(0)
    setResolveFacts([])
    mapUrlRef.current = ''
  }, [])

  const enrichSampleItem = useCallback(
    async (
      token: string,
      itemSources: SourceNode[],
      opts?: { keepMappings?: boolean; existingMappings?: FieldMapping[] },
    ) => {
      let nextSources = buildResolvedSourceNodes(itemSources)
      const facts: ResolveFact[] = []
      for (const shaped of urlShapedBaseSources(nextSources)) {
        const probeUrl = sourceUrl(shaped)
        if (!probeUrl) continue
        try {
          const resolved = await resolveFeedUrl(token, probeUrl)
          const originIds = [
            ...new Set(
              nextSources
                .filter(
                  (s) => s.kind !== 'resolved' && sourceUrl(s) === probeUrl,
                )
                .map((s) => s.id),
            ),
          ]
          for (const originId of originIds) {
            const enriched = enrichResolvedSources(nextSources, originId, resolved)
            nextSources = enriched.sources
            if (originId === shaped.id) facts.push(...enriched.facts)
          }
        } catch (err) {
          facts.push({
            kind: 'failed',
            message: err instanceof Error ? err.message : 'Could not tell what this URL is.',
            sourceId: shaped.id,
          })
        }
      }

      const origins = nextSources.filter((s) => s.kind !== 'resolved')
      const nextMappings = sampleItemMappings(origins, opts)
      const gaps = mappingGapFacts(nextMappings, nextSources)

      return { facts, gaps, nextSources, nextMappings }
    },
    [],
  )

  /**
   * Another item under the page's map. Reading the item can take seconds and the map can change
   * meanwhile, so the map stays as it is now, not as it was when the item was picked.
   */
  const enrichUnderPageMap = useCallback(
    async (token: string, itemSources: SourceNode[]) => {
      const before = getMappings()
      const result = await enrichSampleItem(token, itemSources, { keepMappings: true, existingMappings: before })
      const now = getMappings()
      if (now.length === 0 && now === before) return result
      return { ...result, nextMappings: undefined, gaps: mappingGapFacts(now, result.nextSources) }
    },
    [enrichSampleItem, getMappings],
  )

  const commitEnrichResult = useCallback(
    (result: {
      nextSources: SourceNode[]
      /** Undefined keeps the page's map. */
      nextMappings: FieldMapping[] | undefined
      facts: ResolveFact[]
    }) => {
      setSources(result.nextSources)
      setResolveFacts(result.facts)
      onSampleMapped(result.nextMappings)
    },
    [onSampleMapped],
  )

  const loadSampleForUrl = useCallback(
    async (
      token: string,
      url: string,
      opts?: { keepMappings?: boolean; existingMappings?: FieldMapping[]; itemIndex?: number },
    ) => {
      const preview = await previewFeed(token, url)
      const { items } = await rssXmlToSources(preview.xml)
      const index = Math.min(
        Math.max(opts?.itemIndex ?? 0, 0),
        Math.max(items.length - 1, 0),
      )
      // Written with the result, not before enrich: until then the old sample stays whole.
      const showFeed = () => {
        setRepublishSample(null)
        setFeedItems(items)
        setFeedXml(preview.xml)
        setLoadedUrl(url.trim())
        setChannelTitle(preview.channelTitle)
        setSampleIndex(index)
        mapUrlRef.current = url
      }
      // Enrich turns a failed URL into a fact, so this catches only a mapping helper's throw
      // (G18-06). The feed still shows; the sample and, unless kept, the map go.
      try {
        const result = await enrichSampleItem(token, items[index] ?? [], opts)
        showFeed()
        commitEnrichResult(result)
        const channelNote = preview.channelTitle
          ? `Loaded sample from “${preview.channelTitle}”.`
          : 'Loaded sample from feed.'
        setStatusNote(sampleNote(items, index, result, channelNote))
      } catch (err) {
        showFeed()
        setSources([])
        setResolveFacts([])
        onSampleMapped(opts?.keepMappings ? undefined : [])
        throw err
      }
    },
    [commitEnrichResult, enrichSampleItem, onSampleMapped, setStatusNote],
  )

  const loadRepublishSample = useCallback(
    async (
      token: string,
      migrationId: number,
      index: number,
      /** Which map to use with it: `page` is the one on the page, else as for a feed's sample. */
      map?: 'page' | { keepMappings?: boolean; existingMappings?: FieldMapping[] },
    ) => {
      const found = await getSample(token, migrationId, index)
      const items = [rssItemToSources(found.rawItem)]
      const result =
        map === 'page' ? await enrichUnderPageMap(token, items[0]!) : await enrichSampleItem(token, items[0]!, map)
      setFeedItems(items)
      setFeedXml('')
      setLoadedUrl('')
      setChannelTitle(null)
      setSampleIndex(0)
      mapUrlRef.current = ''
      setRepublishSample({ migrationId, index: found.index, count: found.count, candidateId: found.candidateId })
      commitEnrichResult(result)
      const title = sampleItemTitle(items[0] ?? [])
      setStatusNote(
        [
          found.count > 1 ? `Sample · ${title} · ${found.index + 1} of ${found.count}.` : `Sample · ${title}.`,
          ...result.facts.map((f) => f.message),
          ...result.gaps,
        ].join(' '),
      )
    },
    [commitEnrichResult, enrichSampleItem, enrichUnderPageMap, setStatusNote],
  )

  /** The arrows over a Re-publish sample: the next or previous found post, keeping the map. */
  const stepRepublishSample = useCallback(
    async (delta: number) => {
      const current = republishSample
      if (!current || current.count < 2) return
      await withSession('Sign in to billing to change the sample item.', async (token) => {
        const next = (current.index + delta + current.count) % current.count
        await loadRepublishSample(token, current.migrationId, next, 'page')
      })
    },
    [loadRepublishSample, republishSample, withSession],
  )

  const selectSampleIndex = useCallback(
    async (index: number) => {
      if (index < 0 || index >= feedItems.length || index === sampleIndex) {
        setSamplePickerOpen(false)
        return
      }
      await withSession('Sign in to billing to change the sample item.', async (token) => {
        setSampleIndex(index)
        setSamplePickerOpen(false)
        setSwitching(true)
        try {
          const result = await enrichUnderPageMap(token, feedItems[index] ?? [])
          commitEnrichResult(result)
          setStatusNote(sampleNote(feedItems, index, result))
        } finally {
          setSwitching(false)
        }
      })
    },
    [
      commitEnrichResult,
      enrichUnderPageMap,
      feedItems,
      sampleIndex,
      setStatusNote,
      withSession,
    ],
  )

  const handlePreview = useCallback(async () => {
    setError(null)
    setStatusNote(null)
    await withSession('Sign in to billing to preview feeds.', async (token) => {
      const typedUrl = feedUrl.trim()
      if (!typedUrl) {
        setError('Enter an RSS feed URL.')
        return
      }
      const mappings = getMappings()
      await loadSampleForUrl(token, typedUrl, {
        keepMappings: mappings.length > 0 && mapUrlRef.current === typedUrl,
        existingMappings: mappings,
      })
    })
  }, [feedUrl, getMappings, loadSampleForUrl, setError, setStatusNote, withSession])

  // Setup loads the sample once a typed address looks like one and typing pauses (0298).
  const autoLoad = useRef<number | undefined>(undefined)
  const loadNow = useLatestCallback(() => {
    if (busy) {
      autoLoad.current = window.setTimeout(loadNow, 500)
      return
    }
    void handlePreview()
  })
  useEffect(() => () => window.clearTimeout(autoLoad.current), [])
  const loadSoon = useCallback(
    (url: string) => {
      window.clearTimeout(autoLoad.current)
      if (/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url.trim())) autoLoad.current = window.setTimeout(loadNow, 800)
    },
    [loadNow],
  )

  return {
    feedUrl,
    setFeedUrl,
    feedItems,
    feedXml,
    loadedUrl,
    channelTitle,
    sampleIndex,
    switching,
    samplePickerOpen,
    setSamplePickerOpen,
    sources,
    sourcesRef,
    resolveFacts,
    loadSampleForUrl,
    republishSample,
    loadRepublishSample,
    stepRepublishSample,
    selectSampleIndex,
    handlePreview,
    loadSoon,
    keepMapFor,
    reset,
    resets,
  }
}
