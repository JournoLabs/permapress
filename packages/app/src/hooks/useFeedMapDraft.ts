import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  applyMapping,
  withLookupEntries,
  type FieldMapping,
  type SourceNode,
} from '@seedprotocol/mapping'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import { unsavedFeedMapParts } from '~/helpers/feedMapDraft'
import {
  applySlugDerive,
  toggleAssembleBlock,
  type AssembleBlockId,
} from '~/helpers/feedMapDeriveAssemble'
import {
  HOLD_UNASSIGNED,
  parseUnassignedAuthor,
  type UnassignedAuthor,
} from '~/helpers/unassignedAuthor'
import { lookupEntriesOf, swapLookupRefs } from '~/helpers/feedMapLookup'
import { applyHostMappingChange, autoMapFeed } from '~/helpers/feedMapResolve'
import { emptyPublishWhen, parsePublishWhen, type PublishWhen } from '~/helpers/feedMapWhen'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import type { IdentityRow } from '~/hooks/useOwnedIdentityRows'

export type MapDraftWrite = { publishWhen?: PublishWhen; unassignedAuthor?: UnassignedAuthor }

/**
 * The map being edited: the field map, When and what a name nobody assigned does (0184), each
 * with a ref that async handlers read. `unsavedAgainst` compares it with the saved pipeline;
 * Phase 3's live draft and Update build on that seam.
 */
export function useFeedMapDraft({
  sources,
  identityRows,
  persistDraft,
  setStatusNote,
}: {
  sources: SourceNode[]
  identityRows: IdentityRow[]
  /** Writes the local draft; reads the map, When and the rule from this hook's refs. */
  persistDraft: (next?: MapDraftWrite) => void
  setStatusNote: (note: string | null) => void
}) {
  const [mappings, setMappings] = useState<FieldMapping[]>([])
  const [publishWhen, setPublishWhen] = useState<PublishWhen>(emptyPublishWhen)
  const publishWhenRef = useRef(publishWhen)
  publishWhenRef.current = publishWhen
  // What a name nobody assigned does (0184). A pipeline setting, saved like When.
  const [unassignedAuthor, setUnassignedAuthor] = useState<UnassignedAuthor>(HOLD_UNASSIGNED)
  const unassignedAuthorRef = useRef(unassignedAuthor)
  unassignedAuthorRef.current = unassignedAuthor
  const mappingsRef = useRef<FieldMapping[]>([])
  mappingsRef.current = mappings

  /** Writes the map now, and its ref, so a handler later in the same tick reads it. */
  const replaceMappings = useCallback((next: FieldMapping[]) => {
    mappingsRef.current = next
    setMappings(next)
  }, [])

  /** loadPipeline starts from no map. */
  const reset = useCallback(() => {
    setMappings([])
    setPublishWhen(emptyPublishWhen())
    setUnassignedAuthor(HOLD_UNASSIGNED)
  }, [])

  const mapperSources = useMemo(
    () => sources.filter((s) => s.kind !== 'resolved'),
    [sources],
  )

  const handleMappingsChange = useCallback(
    (next: FieldMapping[]) => {
      const ensured = applyHostMappingChange(mappingsRef.current, next, mapperSources)
      mappingsRef.current = ensured.mappings
      setMappings(ensured.mappings)
      persistDraft()
      if (ensured.note) setStatusNote(ensured.note)
    },
    [mapperSources, persistDraft, setStatusNote],
  )

  const handleHostAutoMap = useCallback(() => {
    // Auto-map rebuilds every edge. Keep the authors entries if authors is still a lookup.
    const entries = lookupEntriesOf(
      mappingsRef.current.find((mapping) => mapping.propertyName === 'authors'),
    )
    const next = autoMapFeed(mapperSources, POST_FEED_MAP_TARGETS).map((mapping) =>
      mapping.propertyName === 'authors' && mapping.resolve === 'lookup' && entries.length
        ? withLookupEntries(mapping, entries)
        : mapping,
    )
    mappingsRef.current = next
    setMappings(next)
    persistDraft()
    return next
  }, [mapperSources, persistDraft])

  const persistMappings = useCallback(
    (next: FieldMapping[]) => {
      mappingsRef.current = next
      setMappings(next)
      persistDraft()
    },
    [persistDraft],
  )

  const handleToggleAssembleBlock = useCallback(
    (id: AssembleBlockId) => {
      persistMappings(toggleAssembleBlock(mappingsRef.current, id))
    },
    [persistMappings],
  )

  const deriveBag = useMemo(() => {
    return applySlugDerive(
      applyMapping(mapperSources, mappings, POST_FEED_MAP_TARGETS) as Record<
        string,
        unknown
      >,
      mappings,
      sources,
    )
  }, [mapperSources, mappings, sources])

  useEffect(() => {
    const swaps = new Map<string, string>()
    for (const row of identityRows) {
      if (row.seedLocalId && row.seedUid) swaps.set(row.seedLocalId, row.seedUid)
    }
    if (swaps.size === 0) return
    const next = swapLookupRefs(mappings, swaps)
    if (next === mappings) return
    mappingsRef.current = next
    setMappings(next)
    persistDraft()
  }, [identityRows, mappings, persistDraft])

  const handleUnassignedAuthor = useCallback(
    (next: UnassignedAuthor) => {
      setUnassignedAuthor(next)
      persistDraft({ unassignedAuthor: next })
    },
    [persistDraft],
  )

  const handleWhenChange = useCallback(
    (next: PublishWhen) => {
      setPublishWhen(next)
      persistDraft({ publishWhen: next })
    },
    [persistDraft],
  )

  /** What differs from the saved pipeline; Run test and Turn on wait for Save (0150). */
  const unsavedAgainst = (
    pipeline: FeedPipelineResponse,
    page: { feedUrl: string; publicationSeedUid: string },
  ) =>
    unsavedFeedMapParts(
      { ...page, mappings, publishWhen, unassignedAuthor },
      {
        feedUrl: pipeline.feedUrl ?? '',
        publicationSeedUid: pipeline.publicationSeedUid,
        mappings: pipeline.mappingDocument.mappings,
        publishWhen: parsePublishWhen(pipeline.publishWhen),
        unassignedAuthor: parseUnassignedAuthor(pipeline),
      },
    )

  return {
    mappings,
    mappingsRef,
    setMappings,
    replaceMappings,
    publishWhen,
    publishWhenRef,
    setPublishWhen,
    unassignedAuthor,
    unassignedAuthorRef,
    setUnassignedAuthor,
    mapperSources,
    deriveBag,
    handleMappingsChange,
    handleHostAutoMap,
    persistMappings,
    handleToggleAssembleBlock,
    handleUnassignedAuthor,
    handleWhenChange,
    unsavedAgainst,
    reset,
  }
}
