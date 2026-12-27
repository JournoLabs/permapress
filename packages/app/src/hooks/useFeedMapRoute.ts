import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchFeedPipeline, fetchFeedRuns } from '~/helpers/autoPublishApi'
import { parseUnassignedAuthor } from '~/helpers/unassignedAuthor'
import { parsePublishWhen } from '~/helpers/feedMapWhen'
import type { useFeedMapDraft } from '~/hooks/useFeedMapDraft'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { useFeedSample } from '~/hooks/useFeedSample'
import { useLatestCallback } from '~/hooks/useLatestCallback'
import type { usePipeline } from '~/hooks/usePipeline'
import type { usePipelineRuns } from '~/hooks/usePipelineRuns'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'

/**
 * The feed map's route: `/auto-publish/:id` loads a saved pipeline into every section. The page is
 * remounted for any other route (useRouteVisit), so only Save moves the route under this hook.
 * Once a pipeline is on the page only another wallet loads it again: a renewed session leaves the
 * author's edits alone, and loads a pipeline only if the first try didn't.
 */
export function useFeedMapRoute({
  routePipelineId,
  wallet,
  isPremiumRef,
  status: { setError, setStatusNote, withSession },
  publication: { setPublicationSeedUid },
  pipe: { setPipeline, pipelineRef, refreshAutomation },
  runs: { setRuns },
  sample: { setFeedUrl, sourcesRef, loadSampleForUrl, keepMapFor, reset: resetSample },
  map: { setMappings, setPublishWhen, setUnassignedAuthor, reset: resetMap },
  clearGuest,
}: {
  routePipelineId: number | null
  /** Whose pipeline it is, lowercased; '' until known, which is not another wallet. */
  wallet: string
  /** null until the subscription status settles. */
  isPremiumRef: { readonly current: boolean | null }
  status: Pick<FeedMapStatus, 'setError' | 'setStatusNote' | 'withSession'>
  publication: Pick<ReturnType<typeof usePublicationChoice>, 'setPublicationSeedUid'>
  pipe: Pick<ReturnType<typeof usePipeline>, 'setPipeline' | 'pipelineRef' | 'refreshAutomation'>
  runs: Pick<ReturnType<typeof usePipelineRuns>, 'setRuns'>
  sample: Pick<
    ReturnType<typeof useFeedSample>,
    'setFeedUrl' | 'sourcesRef' | 'loadSampleForUrl' | 'keepMapFor' | 'reset'
  >
  map: Pick<
    ReturnType<typeof useFeedMapDraft>,
    'setMappings' | 'setPublishWhen' | 'setUnassignedAuthor' | 'reset'
  >
  clearGuest: () => void
}) {
  const [pipelineChecked, setPipelineChecked] = useState(!routePipelineId)
  /** After Save/Turn on, keep the in-memory map when the URL swaps to /auto-publish/:id. */
  const keepMapAcrossRouteRef = useRef(false)
  /** The pipeline this page has, or is loading. `again`: the session changed while it loaded. */
  const openRef = useRef<{
    pipelineId: number
    wallet: string
    state: 'loading' | 'loaded' | 'failed'
    again: boolean
  } | null>(null)

  // Support's grant can arrive while the pipeline loads, so the load reads it at the end.
  const latestRefreshAutomation = useLatestCallback(refreshAutomation)

  /**
   * Opens a saved pipeline: every section starts again from what was saved. True once the pipeline
   * is on the page; a later failure (the sample, the runs) says so itself. `isCurrent` turns false
   * when another wallet's load has taken over.
   */
  const loadPipeline = useLatestCallback(async (pipelineId: number, isCurrent: () => boolean): Promise<boolean> => {
    let loaded = false
    setError(null)
    setStatusNote(null)
    resetSample()
    resetMap()
    clearGuest()
    setPipeline(null)
    setRuns([])
    await withSession('Sign in to billing to manage feeds.', async (token) => {
      const existing = await fetchFeedPipeline(token, pipelineId)
      if (!isCurrent()) return
      setPipeline(existing)
      if (existing) {
        loaded = true
        setPublicationSeedUid(existing.publicationSeedUid)
        // A Re-publish's pipeline on a site with no feed has none (plan 4).
        const existingFeedUrl = existing.feedUrl?.trim() ?? ''
        setFeedUrl(existingFeedUrl)
        keepMapFor(existingFeedUrl)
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
        if (!isCurrent()) return
        setRuns(runList)
      }
      await latestRefreshAutomation(token)
    })
    return loaded
  })

  const openPipeline = useLatestCallback(async (pipelineId: number) => {
    const open = openRef.current
    if (open?.pipelineId === pipelineId && (!wallet || !open.wallet || open.wallet === wallet)) {
      open.wallet ||= wallet
      if (open.state === 'loaded') return
      if (open.state === 'loading') {
        open.again = true
        return
      }
    }
    const opening: NonNullable<typeof openRef.current> = { pipelineId, wallet, state: 'loading', again: false }
    openRef.current = opening
    const isCurrent = () => openRef.current === opening
    const loaded = await loadPipeline(pipelineId, isCurrent)
    if (!isCurrent()) return
    opening.state = loaded ? 'loaded' : 'failed'
    setPipelineChecked(true)
    if (!loaded && opening.again) void openPipeline(pipelineId)
  })

  // Save moving the URL to its new pipeline keeps the page as it is. `withSession` changes with the
  // session: a pipeline that couldn't load without one gets another try.
  useEffect(() => {
    if (!routePipelineId) return
    const saved = keepMapAcrossRouteRef.current
    keepMapAcrossRouteRef.current = false
    // Kept only when the map is on screen; Save before a sample loaded loads the pipeline.
    if (saved && pipelineRef.current?.id === routePipelineId && sourcesRef.current.length > 0) {
      openRef.current = { pipelineId: routePipelineId, wallet, state: 'loaded', again: false }
      return
    }
    void openPipeline(routePipelineId)
  }, [openPipeline, pipelineRef, routePipelineId, sourcesRef, wallet, withSession])

  /** Save or Turn on made the draft this pipeline; the URL moving to it keeps the page. */
  const keepAcrossRoute = useCallback(() => {
    keepMapAcrossRouteRef.current = true
  }, [])

  return { pipelineChecked, keepAcrossRoute }
}
