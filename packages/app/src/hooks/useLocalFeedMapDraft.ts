import { useCallback, useEffect, useRef, useState } from 'react'
import type { NavigateFunction } from 'react-router'
import type { FieldMapping } from '@seedprotocol/mapping'
import {
  fetchFeedPipelines,
  isLegacyPublicationSeedRoute,
  type FeedPipelineResponse,
} from '~/helpers/autoPublishApi'
import {
  clearFeedMapDraft,
  createFeedMapDraftId,
  readFeedMapDraft,
  writeFeedMapDraft,
  type FeedMapDraft,
} from '~/helpers/feedMapDraft'
import type { UnassignedAuthor } from '~/helpers/unassignedAuthor'
import type { PublishWhen } from '~/helpers/feedMapWhen'
import type { MapDraftWrite } from '~/hooks/useFeedMapDraft'
import type { PublicationIds } from '~/hooks/usePublicationChoice'

export type DraftWrite = MapDraftWrite & { feedUrl?: string }

type Ref<T> = { readonly current: T }

/**
 * The feed map kept in localStorage until its first Save: the draft id in the URL, the legacy
 * publication-uid redirect, restoring a draft once the route settles, loading its sample again,
 * and `persistDraft`, which every section calls after its own edit. A saved pipeline has no
 * local draft.
 */
export function useLocalFeedMapDraft({
  route: { draftIdParam, pipelineIdParam, routePipelineId, navigate },
  walletLower,
  pipeline,
  pipelineChecked,
  ensureSession,
  refs: { publicationIdsRef, mappingsRef, publishWhenRef, unassignedAuthorRef },
  onRestore,
  canResumeSample,
  resumeSample,
}: {
  route: {
    draftIdParam: string | undefined
    pipelineIdParam: string | undefined
    routePipelineId: number | null
    navigate: NavigateFunction
  }
  walletLower: string
  pipeline: FeedPipelineResponse | null
  /** The route has settled: a draft route at once, a pipeline once it has loaded. */
  pipelineChecked: boolean
  ensureSession: () => Promise<string | null>
  refs: {
    publicationIdsRef: Ref<PublicationIds>
    mappingsRef: Ref<FieldMapping[]>
    publishWhenRef: Ref<PublishWhen>
    unassignedAuthorRef: Ref<UnassignedAuthor>
  }
  /** Writes a stored draft back into each section. */
  onRestore: (draft: FeedMapDraft) => void
  /** The sample needs Premium and a wallet. */
  canResumeSample: boolean
  /** Loads the restored draft's sample. Stable. */
  resumeSample: (url: string) => Promise<void>
}) {
  const [draftId, setDraftId] = useState(draftIdParam ?? '')
  const draftHydratedRef = useRef(false)
  const resumeDraftSampleRef = useRef<string | null>(null)

  useEffect(() => {
    if (draftIdParam) {
      setDraftId(draftIdParam)
      return
    }
    if (routePipelineId || isLegacyPublicationSeedRoute(pipelineIdParam)) return
    const id = createFeedMapDraftId()
    setDraftId(id)
    navigate(`/auto-publish/draft/${encodeURIComponent(id)}`, { replace: true })
  }, [draftIdParam, navigate, pipelineIdParam, routePipelineId])

  useEffect(() => {
    if (!isLegacyPublicationSeedRoute(pipelineIdParam)) return
    void (async () => {
      const token = await ensureSession()
      if (!token) {
        navigate('/auto-publish', { replace: true })
        return
      }
      try {
        const list = await fetchFeedPipelines(token)
        const matches = list.filter((row) => row.publicationSeedUid === pipelineIdParam)
        if (matches.length === 1) {
          navigate(`/auto-publish/${matches[0]!.id}`, { replace: true })
          return
        }
      } catch {
        /* fall through */
      }
      navigate('/auto-publish', { replace: true })
    })()
  }, [ensureSession, navigate, pipelineIdParam])

  /**
   * The route changed. `hydrated` true keeps what is on screen (Save moved the URL to the
   * pipeline); false restores the next draft once the route settles.
   */
  const restart = useCallback((hydrated: boolean) => {
    draftHydratedRef.current = hydrated
    resumeDraftSampleRef.current = null
  }, [])

  useEffect(() => {
    if (pipeline) return
    if (!pipelineChecked || draftHydratedRef.current || !walletLower || !draftId) return
    draftHydratedRef.current = true
    const draft = readFeedMapDraft(walletLower, draftId)
    if (!draft) return
    onRestore(draft)
    if (draft.feedUrl?.trim()) resumeDraftSampleRef.current = draft.feedUrl.trim()
  }, [draftId, onRestore, pipeline, pipelineChecked, walletLower])

  useEffect(() => {
    if (!pipelineChecked || pipeline || !canResumeSample) return
    const url = resumeDraftSampleRef.current
    if (!url) return
    resumeDraftSampleRef.current = null
    void resumeSample(url)
  }, [canResumeSample, pipeline, pipelineChecked, resumeSample])

  /**
   * Writes the local draft. The publication ids, the map, When and the rule come from refs their
   * handlers write, so a handler calls this after its own setState and the draft has it (G18-03).
   */
  const persistDraft = useCallback(
    (next: DraftWrite = {}) => {
      if (pipeline || !walletLower || !draftId) return
      writeFeedMapDraft(walletLower, draftId, {
        ...publicationIdsRef.current,
        ...(Object.prototype.hasOwnProperty.call(next, 'feedUrl')
          ? { feedUrl: next.feedUrl }
          : {}),
        mappings: mappingsRef.current,
        publishWhen: next.publishWhen ?? publishWhenRef.current,
        unassignedAuthor: next.unassignedAuthor ?? unassignedAuthorRef.current,
      })
    },
    [draftId, mappingsRef, pipeline, publicationIdsRef, publishWhenRef, unassignedAuthorRef, walletLower],
  )

  /** Save made the draft a pipeline. */
  const clearDraft = useCallback(() => {
    if (walletLower && draftId) clearFeedMapDraft(walletLower, draftId)
  }, [draftId, walletLower])

  return { draftId, persistDraft, clearDraft, restart }
}
