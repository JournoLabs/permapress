import { useCallback, useState } from 'react'
import type { IItem } from '@seedprotocol/sdk'
import { listEntryId } from '~/helpers/portfolioLists'
import { fetchOutcomeFact, isFetchOutcome } from '~/helpers/portfolioWork'
import { failureToast, outcomeToast } from '~/helpers/toast'
import type { AddWorkResult } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { useAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRuns'
import { useAddPortfolioWork } from '~/services/addPortfolioWork/useAddPortfolioWork'

/** The route that reads a clip's saved copy (0199). */
export function savedCopyPath(portfolio: IItem<any>, clip: IItem<any>): string {
  return `/portfolios/${listEntryId(portfolio)}/copies/${listEntryId(clip)}`
}

/**
 * The toast after *Take copy again* (0159). A published clip's earlier copy stays in the record
 * (0199); a draft's is replaced on this device, so the toast doesn't claim it stays.
 */
export function takeCopyAgainToast(result: AddWorkResult, published: boolean) {
  if (result === 'saved') {
    outcomeToast(published ? 'New copy saved. The earlier one stays in the record.' : 'New copy saved.')
    return
  }
  if (result === 'signedOut') {
    failureToast('Sign in to take a copy. Nothing changed.')
    return
  }
  const why = isFetchOutcome(result) ? fetchOutcomeFact(result) : 'Nothing was kept.'
  failureToast(`${why} The copy you had is unchanged.`)
}

/**
 * *Take copy again* (0199) for one clip, from its sheet or its copy page. `fetching` is true while
 * this take or any Add work run of the clip is going; `take` does nothing then, and shows the
 * toast when it ends.
 */
export function useTakeCopy(localId: string | undefined, url: string, published: boolean) {
  const { takeCopyAgain, canFetch } = useAddPortfolioWork()
  const run = useAddWorkRun(localId)
  const [taking, setTaking] = useState(false)
  const fetching = taking || (!!run && run.step !== 'done')

  const take = useCallback(async () => {
    if (!localId || !url || fetching) return
    setTaking(true)
    try {
      takeCopyAgainToast(await takeCopyAgain(localId, url), published)
    } finally {
      setTaking(false)
    }
  }, [localId, url, published, fetching, takeCopyAgain])

  return { take, fetching, canFetch }
}
