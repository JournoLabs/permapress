import { FC, useCallback, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { getCorrectId } from '@seedprotocol/sdk'
import { SeedHtml, useItem, useItemProperty } from '@seedprotocol/react'
import { formatClipDate, portfolioHost, sanitizeHtml, stripLeadingHead } from '@permapress/imprint'
import PageContainer from '~/components/Page/PageContainer'
import { takeCopyAgainToast } from '~/components/Portfolio/PortfolioItemSheet'
import { isFilePropertyValueResolved } from '~/helpers/filePropertyValue'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { useAddPortfolioWork } from '~/services/addPortfolioWork/useAddPortfolioWork'
import { useAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRuns'
import { underlineActionClass } from '~/components/ui/button'

const action = `${underlineActionClass} text-[13px]`

function useText(ids: { seedLocalId?: string; seedUid?: string }, propertyName: string) {
  const { property, isLoading } = useItemProperty({ ...ids, propertyName })
  const value = property?.value
  return { value: typeof value === 'string' ? value : '', property, isLoading }
}

/**
 * A clip's saved copy (0199), for the author only until question 34: the extracted page in the post
 * reading layout under one plain line saying where and when it was taken. Ink throughout; the copy
 * is stored bytes, not the record.
 */
const PortfolioCopyPage: FC = () => {
  const { clipId = '' } = useParams()
  const { localId: seedLocalId, uid: seedUid } = getCorrectId(clipId)
  const ids = { seedLocalId: seedLocalId || undefined, seedUid }
  const { item: clip } = useItem({ modelName: 'PortfolioClip', ...ids })
  const url = useText(ids, 'url').value
  const title = useText(ids, 'title').value
  const savedAt = useText(ids, 'savedAt').value
  const copy = useText(ids, 'copy')
  const { takeCopyAgain, canFetch } = useAddPortfolioWork()
  const run = useAddWorkRun(clip?.seedLocalId || seedLocalId || undefined)
  const [taking, setTaking] = useState(false)

  const html = isFilePropertyValueResolved('html', copy.value) ? copy.value : ''
  // The copy keeps the page's own title (0119); the layout prints it once, as the reader does.
  // Sanitize last: stripLeadingHead re-serializes.
  const typeset = useCallback(
    (raw: string) => sanitizeHtml(stripLeadingHead(raw, { title: title || undefined })),
    [title],
  )
  const host = portfolioHost(url)
  const fetching = taking || (!!run && run.step !== 'done')

  const takeAgain = async () => {
    const localId = clip?.seedLocalId || seedLocalId
    if (!localId || !url || fetching) return
    setTaking(true)
    try {
      takeCopyAgainToast(await takeCopyAgain(localId, url), !!(clip?.seedUid || seedUid))
    } finally {
      setTaking(false)
    }
  }

  return (
    <PageContainer>
      <div className="border border-rule bg-paper">
        <article className="mx-auto max-w-[720px] px-5 pb-10 pt-8 sm:px-8">
          <p className="m-0 text-[13px] text-ink-2">
            {savedAt
              ? `Saved from ${host || 'the original'} on ${formatClipDate(savedAt)}. The original may have changed since.`
              : 'No copy was taken of this link.'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            {url ? (
              <button type="button" className={action} onClick={() => void openExternalUrl(url)}>
                Open original ↗
              </button>
            ) : null}
            {url && canFetch ? (
              <button type="button" className={action} disabled={fetching} onClick={() => void takeAgain()}>
                {fetching ? 'Taking a copy…' : 'Take copy again'}
              </button>
            ) : null}
          </div>

          <h1 className="mt-8 text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em] text-ink">
            {title || host || 'Untitled'}
          </h1>
          {html ? (
            <SeedHtml html={html} sanitize={typeset} className="imprint-prose mt-9" />
          ) : (
            <p className="mt-9 text-[15px] text-ink-3">
              {copy.isLoading || copy.value ? 'Loading the copy…' : 'There is no saved copy on this device.'}
            </p>
          )}
        </article>
      </div>
    </PageContainer>
  )
}

/** `/portfolios/:id/copies` has no list of its own (the copies are on the rows), so the breadcrumb doesn't link it. */
export const PortfolioCopiesIndex: FC = () => {
  const { portfolioId = '' } = useParams()
  return <Navigate to={`/portfolios/${portfolioId}`} replace />
}

export default PortfolioCopyPage
