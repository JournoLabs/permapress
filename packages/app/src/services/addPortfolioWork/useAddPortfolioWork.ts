import { useCallback } from 'react'
import { useBillingSession } from '~/billing/BillingSessionContext'
import { addFilesToSection, addWorkToSection } from '~/helpers/createPortfolio'
import { listIfNoImageAndSay } from '~/helpers/portfolioGallery'
import type { ListItem } from '~/helpers/portfolioLists'
import type { FileKind } from '~/helpers/portfolioWork'
import { startAddWork } from '~/services/addPortfolioWork/addPortfolioWorkRuns'

/**
 * Add work for a section (0197): rows first, then one `add-work` run per row. Links are
 * fetched through the signed-in resolve endpoint; without a billing API they stay links, as
 * before Phase 3.
 */
export function useAddPortfolioWork() {
  const { billingEnabled } = useBillingSession()

  const fetchLink = useCallback(
    (clipId: string, url: string, copyOnly = false) => startAddWork({ source: 'link', clipId, url, copyOnly }),
    [],
  )

  /** Rows for each link at once, then the fetches, side by side. Resolves with the new clip ids. */
  const addLinks = useCallback(
    async (section: ListItem, urls: readonly string[]) => {
      const ids = await addWorkToSection(section, urls)
      if (billingEnabled) ids.forEach((id, i) => void fetchLink(id, urls[i]!))
      // Nothing will fetch an image for these, so a Gallery section shows as List now (0340).
      else await listIfNoImageAndSay(section, ids)
      return ids
    },
    [billingEnabled, fetchLink],
  )

  const addFiles = useCallback(
    async (section: ListItem, files: ReadonlyArray<{ file: File; kind: FileKind }>) => {
      const ids = await addFilesToSection(section, files)
      ids.forEach((clipId, i) => void startAddWork({ source: 'file', clipId, ...files[i]! }))
      return ids
    },
    [],
  )

  /** *Take copy again* (0199): fetches the link again and writes only the copy and its date. */
  const takeCopyAgain = useCallback(
    (clipId: string, url: string) => fetchLink(clipId, url, true),
    [fetchLink],
  )

  return { addLinks, addFiles, takeCopyAgain, canFetch: billingEnabled }
}
