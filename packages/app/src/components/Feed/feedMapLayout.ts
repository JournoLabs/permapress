import type { ReactNode } from 'react'
import type { SupportSessionResponse } from '~/helpers/billingApi'
import type { useFeedAuthors } from '~/hooks/useFeedAuthors'
import type { useFeedMapDraft } from '~/hooks/useFeedMapDraft'
import type { FeedMapStatus } from '~/hooks/useFeedMapStatus'
import type { useFeedSample } from '~/hooks/useFeedSample'
import type { DraftWrite } from '~/hooks/useLocalFeedMapDraft'
import type { usePipeline } from '~/hooks/usePipeline'
import type { usePipelineRuns } from '~/hooks/usePipelineRuns'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'
import type { useSampleGuest } from '~/hooks/useSampleGuest'
import type { SupportRefusal } from '~/support/supportCopy'

/**
 * What FeedMapPage hands the layout it picks: its hooks' results, the facts it works out from them,
 * and the parts both layouts place. "Checking subscription…" unmounts a layout, so state that has
 * to outlive that belongs in the page's hooks, not in a layout.
 */
export type FeedMapLayoutProps = {
  support: {
    active: boolean
    /** Null outside support mode. */
    session: SupportSessionResponse | null
    /** The feed is on, so support may only read it, apart from authors and Turn off (0224). */
    running: boolean
    /** Set, the whole page is read-only (0219). */
    refusal: SupportRefusal | null
    recordsError: string | null
  }
  status: Pick<FeedMapStatus, 'busy' | 'error' | 'statusNote'>
  persistDraft: (next?: DraftWrite) => void
  sample: ReturnType<typeof useFeedSample>
  map: ReturnType<typeof useFeedMapDraft>
  publication: ReturnType<typeof usePublicationChoice>
  pipe: ReturnType<typeof usePipeline>
  runs: ReturnType<typeof usePipelineRuns>
  authors: ReturnType<typeof useFeedAuthors>
  guest: ReturnType<typeof useSampleGuest>
  facts: {
    feedAnswered: boolean
    /** A saved feed without Premium: it stays readable and draws no writes (0222). */
    needsPremium: boolean
    /** What the feed's site has to do before items go out (0345). */
    linkFact: string | null
  }
  parts: {
    dialogs: ReactNode
    more: ReactNode
    commitRow: ReactNode
    runsSection: ReactNode
    linkBack: ReactNode
    premiumNeededFact: ReactNode
  }
}
