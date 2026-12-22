import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchFeedPipeline, fetchFeedRuns } from '~/helpers/autoPublishApi'
import { parseUnassignedAuthor } from '~/helpers/unassignedAuthor'
import { emptyPublishWhen, parsePublishWhen } from '~/helpers/feedMapWhen'
import type { useFeedMapDraft } from '~/hooks/useFeedMapDraft'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { useFeedSample } from '~/hooks/useFeedSample'
import type { usePipeline } from '~/hooks/usePipeline'
import type { usePipelineRuns } from '~/hooks/usePipelineRuns'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'

/**
 * The feed map's route: `/auto-publish/:id` loads a saved pipeline into every section, and a
 * new route starts every section again. `loadPipeline` orchestrates each hook's reset, so it
 * takes the sections. Call useLocalFeedMapDraft after this hook: its restore must follow the
 * route effect's restart.
 */
export function useFeedMapRoute({
  draftIdParam,
  routePipelineId,
  isPremiumRef,
  status: { setError, setStatusNote, withSession },
  publication: { setPublicationSeedUid, setPublicationLocalId },
  pipe: { setPipeline, pipelineRef, refreshAutomation },
  runs: { setRuns },
  sample: { setFeedUrl, sourcesRef, loadSampleForUrl, reset: resetSample },
  map: { setMappings, setPublishWhen, setUnassignedAuthor, reset: resetMap },
  clearGuest,
  restartDraft,
}: {
  draftIdParam: string | undefined
  routePipelineId: number | null
  /** null until the subscription status settles. */
  isPremiumRef: { readonly current: boolean | null }
  status: Pick<FeedMapStatus, 'setError' | 'setStatusNote' | 'withSession'>
  publication: Pick<
    ReturnType<typeof usePublicationChoice>,
    'setPublicationSeedUid' | 'setPublicationLocalId'
  >
  pipe: Pick<ReturnType<typeof usePipeline>, 'setPipeline' | 'pipelineRef' | 'refreshAutomation'>
  runs: Pick<ReturnType<typeof usePipelineRuns>, 'setRuns'>
  sample: Pick<
    ReturnType<typeof useFeedSample>,
    'setFeedUrl' | 'sourcesRef' | 'loadSampleForUrl' | 'reset'
  >
  map: Pick<
    ReturnType<typeof useFeedMapDraft>,
    'setMappings' | 'setPublishWhen' | 'setUnassignedAuthor' | 'reset'
  >
  clearGuest: () => void
  /** useLocalFeedMapDraft's restart. */
  restartDraft: (hydrated: boolean) => void
}) {
  const [pipelineChecked, setPipelineChecked] = useState(!routePipelineId)
  /** After Save/Turn on, keep the in-memory map when the URL swaps to /auto-publish/:id. */
  const keepMapAcrossRouteRef = useRef(false)

  /** Opens a saved pipeline: every section starts again from what was saved. */
  const loadPipeline = useCallback(
    async (pipelineId: number) => {
      setError(null)
      setStatusNote(null)
      resetSample()
      resetMap()
      clearGuest()
      setPipeline(null)
      setRuns([])
      await withSession('Sign in to billing to manage feeds.', async (token) => {
        const existing = await fetchFeedPipeline(token, pipelineId)
        setPipeline(existing)
        if (existing) {
          setPublicationSeedUid(existing.publicationSeedUid)
          // A Re-publish's pipeline on a site with no feed has none (plan 4).
          const existingFeedUrl = existing.feedUrl?.trim() ?? ''
          setFeedUrl(existingFeedUrl)
          setMappings(existing.mappingDocument.mappings)
          setPublishWhen(parsePublishWhen(existing.publishWhen))
          setUnassignedAuthor(parseUnassignedAuthor(existing))
          // The sample needs Premium; without it the page shows the saved settings alone.
          if (existingFeedUrl && isPremiumRef.current !== false) {
            try {
              await loadSampleForUrl(token, existingFeedUrl, {
                keepMappings: true,
                existingMappings: existing.mappingDocument.mappings,
              })
            } catch (sampleErr) {
              setStatusNote(
                sampleErr instanceof Error
                  ? `Loaded the saved settings. Load sample to restore the map: ${sampleErr.message}`
                  : 'Loaded the saved settings. Load sample to restore the map.',
              )
            }
          }
          const runList = await fetchFeedRuns(token, pipelineId)
          setRuns(runList)
        }
        await refreshAutomation(token)
      })
    },
    [
      clearGuest,
      isPremiumRef,
      loadSampleForUrl,
      refreshAutomation,
      resetMap,
      resetSample,
      setError,
      setFeedUrl,
      setMappings,
      setPipeline,
      setPublicationSeedUid,
      setPublishWhen,
      setRuns,
      setStatusNote,
      setUnassignedAuthor,
      withSession,
    ],
  )

  // One effect for a route change (G18-02). Save moving the URL to its new pipeline keeps the
  // page as it is; any other route starts again: a draft is restored, a pipeline loads. A new
  // loadPipeline alone (the session changed) loads the pipeline again, as before.
  const lastRouteRef = useRef<string | null>(null)
  useEffect(() => {
    const route = `${draftIdParam ?? ''}|${routePipelineId ?? ''}`
    const routeChanged = lastRouteRef.current !== route
    lastRouteRef.current = route
    const saved = keepMapAcrossRouteRef.current && Boolean(routePipelineId)
    if (routeChanged) {
      restartDraft(saved)
      if (!saved) {
        setPipelineChecked(!routePipelineId)
        setPipeline(null)
        if (!routePipelineId) {
          setPublicationSeedUid('')
          setPublicationLocalId('')
          setPublishWhen(emptyPublishWhen())
        }
      }
    }
    if (!routePipelineId) {
      setPipelineChecked(true)
      return
    }
    keepMapAcrossRouteRef.current = false
    // Kept only when the map is on screen; Save before a sample loaded loads the pipeline.
    if (saved && pipelineRef.current?.id === routePipelineId && sourcesRef.current.length > 0) {
      setPipelineChecked(true)
      return
    }
    void loadPipeline(routePipelineId).finally(() => {
      setPipelineChecked(true)
    })
  }, [
    draftIdParam,
    loadPipeline,
    pipelineRef,
    restartDraft,
    routePipelineId,
    setPipeline,
    setPublicationLocalId,
    setPublicationSeedUid,
    setPublishWhen,
    sourcesRef,
  ])

  /** Save or Turn on made the draft this pipeline; the URL moving to it keeps the page. */
  const keepAcrossRoute = useCallback(() => {
    keepMapAcrossRouteRef.current = true
  }, [])

  return { pipelineChecked, keepAcrossRoute }
}
