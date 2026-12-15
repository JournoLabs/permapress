import React, { FC, Profiler, useCallback, useState } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import ManageHead from '~/components/Manage/ManageHead'
import PublishHeadActions from '~/components/Manage/PublishHeadActions'
import { useParams } from 'react-router'
import { useManagePublish } from '~/hooks/useManagePublish'
import { useManageHead } from '~/hooks/useManageHead'
import { PublishPendingDiffProvider } from '~/contexts/PublishPendingDiffContext'
import LiveFact from '~/components/Manage/LiveFact'
import HandleHeadLine from '~/components/Handles/HandleHeadLine'
import { sealDraftAccent } from '~/helpers/sealDraftAccent'
import PortfolioManage, { type DetailsOpen } from '~/components/Portfolio/PortfolioManage'
import PerfHud from '~/components/Dev/PerfHud'
import { onPerfRender, usePerfPage, usePerfTrace, usePerfTraceOf } from '~/helpers/perfProfile'
import { useEasSyncInProgress } from '~/helpers/easSync'
import { underlineActionClass } from '~/components/ui/button'

const PortfolioEditPage: FC = () => {
  const params = useParams()
  const { portfolioId: portfolioIdParam } = params
  usePerfPage('edit')
  // The portfolio's text fields live in the sheet; under the head, the page is the work (0208, 0214).
  const [details, setDetails] = useState<DetailsOpen>(null)
  const closeDetails = useCallback(() => setDetails(null), [])
  const toggleDetails = useCallback(() => setDetails((d) => (d ? null : 'open')), [])

  const publish = useManagePublish({
    modelName: 'Portfolio',
    routeId: portfolioIdParam,
    beforePublish: sealDraftAccent,
    publishEditedChildren: true,
  })
  const { item: portfolio, owned, pendingCount, settled } = publish
  const { isPublishedDisplay } = publish.pendingState
  const { seedUid, livePage, preview, name, onMoveToTrash } = useManageHead('Portfolio', publish)

  // What the head waits on before it holds still (0213); each change is a mark in the profile.
  // Whether an EAS sync runs while reads stall on load. Only a profile subscribes to it.
  usePerfTraceOf('edit.easSyncInProgress', useEasSyncInProgress)
  usePerfTrace('edit.portfolio', !!portfolio)
  usePerfTrace('edit.owned', owned)
  usePerfTrace('edit.pendingDiffLoading', publish.trace.pendingDiffLoading)
  usePerfTrace('edit.publishGraphLoading', publish.trace.publishGraphLoading)
  usePerfTrace('edit.pendingCount', pendingCount)
  usePerfTrace('edit.settled', settled)
  usePerfTrace('edit.publishValue', publish.trace.publishValue ?? null)
  usePerfTrace('edit.publishStarting', publish.trace.isPublishStarting)

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer className="max-w-6xl">
          <Profiler id="edit.header" onRender={onPerfRender}>
            <ManageHead
              model="Portfolio"
              ids={{ seedLocalId: publish.seedLocalId, seedUid }}
              sealed={isPublishedDisplay && pendingCount === 0}
              onSelectText={portfolio ? (field) => setDetails(field === 'name' ? 'name' : 'description') : undefined}
              fact={
                <>
                  {portfolio && !name?.trim() ? (
                    <button
                      type="button"
                      className={`${underlineActionClass} mb-1.5 block text-[13px]`}
                      onClick={() => setDetails('name')}
                    >
                      Add a name
                    </button>
                  ) : null}
                  <LiveFact livePage={livePage} {...publish.liveFact} />
                  <HandleHeadLine seedUid={seedUid} live={!!livePage} />
                </>
              }
              notices={publish.notices}
              actions={
                <PublishHeadActions
                  {...publish.headActions}
                  seedUid={seedUid}
                  kicker="Portfolio · run"
                  title={name}
                  onDetails={toggleDetails}
                  detailsDisabled={!portfolio}
                  viewPageUrl={livePage?.url}
                  preview={preview}
                  trash={{
                    onMoveToTrash,
                    subtitle: 'This address stops resolving here. Its records stay on the permanent record.',
                  }}
                />
              }
            />
          </Profiler>

          <div className="mx-auto max-w-[960px] px-5 sm:px-8">
            {portfolio ? (
              <Profiler id="edit.manage" onRender={onPerfRender}>
                <PortfolioManage
                  portfolio={portfolio}
                  details={details}
                  onCloseDetails={closeDetails}
                />
              </Profiler>
            ) : null}
          </div>
        </PageContainer>
      </PublishPendingDiffProvider>
      <PerfHud />
    </>
  )
}

export default PortfolioEditPage
