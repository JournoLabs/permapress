import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { FeedMapTab } from '~/components/Feed/setup/SetupLayout'
import type { FeedMapStepId } from '~/helpers/feedMapSteps'

/**
 * Where the author is in Setup (0298): the tab, which `?tab=republish` can open, and the step they
 * chose. The page holds this above its layouts, so it outlives "Checking subscription…".
 */
export function useSetupNav({ republishOn }: { republishOn: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTabState] = useState<FeedMapTab>('setup')
  // `?tab=republish` opens it; the flags settle after the first render.
  const wantsRepublish = searchParams.get('tab') === 'republish'
  useEffect(() => {
    if (republishOn && wantsRepublish) setTabState('republish')
  }, [republishOn, wantsRepublish])
  const setTab = (next: FeedMapTab) => {
    setTabState(next)
    if ((next === 'republish') !== wantsRepublish) {
      setSearchParams(
        (params) => {
          const out = new URLSearchParams(params)
          if (next === 'republish') out.set('tab', 'republish')
          else out.delete('tab')
          return out
        },
        { replace: true },
      )
    }
  }
  /** null until the author picks one: the page opens on the first unanswered step. */
  const [chosenStep, setChosenStep] = useState<FeedMapStepId | null>(null)

  return { tab, setTab, chosenStep, setChosenStep }
}
