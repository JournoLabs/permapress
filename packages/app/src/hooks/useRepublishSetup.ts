import { useEffect, useRef, useState } from 'react'
import { rssItemToSources, type SourceNode } from '@seedprotocol/mapping'
import type { CanonicalHome } from '@permapress/imprint'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import { composeSamplePreview } from '~/helpers/feedMapSamplePreview'
import { composeFeedMapTestPlan } from '~/helpers/feedMapTestPlan'
import { POST_FEED_MAP_TARGETS } from '~/helpers/postFeedMapTargets'
import type { TestResult } from '~/helpers/republishApi'
import { isInspected, sampleIndexOf } from '~/helpers/republishView'
import { testAnswer } from '~/helpers/testAnswer'
import type { useFeedMapDraft } from '~/hooks/useFeedMapDraft'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { useFeedSample } from '~/hooks/useFeedSample'
import { useLatestCallback } from '~/hooks/useLatestCallback'
import { useRepublish } from '~/hooks/useRepublish'
import type { useSampleGuest } from '~/hooks/useSampleGuest'
import type { useSetupNav } from '~/hooks/useSetupNav'

/**
 * A pipeline's Re-publish as Setup uses it (plan 4): the Re-publish itself, the sample a pipeline
 * with no feed takes from its posts, and what the Re-publish tab opens in Setup.
 */
export function useRepublishSetup({
  pipelineId,
  republishOn,
  isPremium,
  pipeline,
  status,
  sample,
  map,
  openTestPlan,
  nav: { setTab, setChosenStep },
}: {
  pipelineId: number | null
  republishOn: boolean
  isPremium: boolean
  pipeline: FeedPipelineResponse | null
  status: Pick<FeedMapStatus, 'withSession'>
  sample: Pick<ReturnType<typeof useFeedSample>, 'loadRepublishSample' | 'resets' | 'sources' | 'sourcesRef'>
  map: Pick<ReturnType<typeof useFeedMapDraft>, 'mappingsRef' | 'publishWhen'>
  openTestPlan: ReturnType<typeof useSampleGuest>['openTestPlan']
  nav: Pick<ReturnType<typeof useSetupNav>, 'setTab' | 'setChosenStep'>
}) {
  const republish = useRepublish({ pipelineId, enabled: republishOn })
  // Home for the Re-publish's posts, chosen on Which posts and written by the confirm (P12).
  const [home, setHome] = useState<CanonicalHome>('source')
  // A pipeline with no feed shapes its map from the Re-publish's posts (plan 4).
  const feedless = Boolean(republishOn && pipeline && !pipeline.feedUrl)
  const republishReady = republish.migration && isInspected(republish.migration) ? republish.migration.id : null
  /** The post that didn't load, and the sample it would have replaced. */
  const [failed, setFailed] = useState<{ migrationId: number; index: number; sources: SourceNode[] } | null>(null)
  const loadPost = useLatestCallback(
    async (migrationId: number, index: number, mapping: Parameters<typeof sample.loadRepublishSample>[3]) => {
      const sources = sample.sourcesRef.current
      const loaded = await status.withSession('Sign in to billing to load a sample.', async (token) => {
        await sample.loadRepublishSample(token, migrationId, index, mapping)
        return true
      })
      if (!loaded) setFailed({ migrationId, index, sources })
    },
  )
  // One load by itself per Re-publish and per sample reset. A failed one stays asked for: trying
  // again from here would repeat the request, or the sign-in prompt, on every render.
  const askedFor = useRef<string | null>(null)
  useEffect(() => {
    // Reading a post off the site needs Premium.
    if (!isPremium || !feedless || republishReady == null) return
    const key = `${republishReady}:${sample.resets}`
    if (askedFor.current === key) return
    askedFor.current = key
    const saved = pipeline?.mappingDocument.mappings ?? []
    void loadPost(republishReady, 0, { keepMappings: saved.length > 0, existingMappings: saved })
  }, [feedless, isPremium, loadPost, pipeline, republishReady, sample.resets])
  /** Try again: the post that didn't load, under the page's map. Null once any sample has loaded since. */
  const retrySample =
    isPremium && failed && failed.sources === sample.sources
      ? () => void loadPost(failed.migrationId, failed.index, 'page')
      : null
  /** Test's Open in Setup: Shape the post, with that post as the sample. */
  const openInSetup = (candidateId: number) => {
    const m = republish.migration
    const index = sampleIndexOf(republish.candidates, candidateId)
    setTab('setup')
    setChosenStep('shape')
    if (!m || index == null) return
    void loadPost(m.id, index, 'page')
  }
  /** A test's result in 0123's guest: the item the map read, through the map as it is now. */
  const openTestResult = (result: TestResult) => {
    const itemSources = rssItemToSources(result.rawItem)
    const mappings = map.mappingsRef.current
    const model = composeSamplePreview(itemSources, mappings, POST_FEED_MAP_TARGETS)
    const plan = composeFeedMapTestPlan({
      sources: itemSources,
      mappings,
      sampleXml: JSON.stringify(result.rawItem, null, 2),
      publishWhen: map.publishWhen,
      preview: model,
      answer: testAnswer(result),
    })
    openTestPlan(model, plan)
  }

  return { republish, feedless, home, setHome, openInSetup, openTestResult, retrySample }
}
