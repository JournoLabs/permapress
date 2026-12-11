import React, { FC, Profiler, useCallback, useState } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import ManageHead from '~/components/Manage/ManageHead'
import PublishHeadActions from '~/components/Manage/PublishHeadActions'
import { useItemProperty } from '@seedprotocol/react'
import { useNavigate, useParams } from 'react-router'
import { useManagePublish } from '~/hooks/useManagePublish'
import { PublishPendingDiffProvider } from '~/contexts/PublishPendingDiffContext'
import { moveToTrash } from '~/helpers/trash'
import LiveFact from '~/components/Manage/LiveFact'
import HandleHeadLine from '~/components/Handles/HandleHeadLine'
import { managePreview } from '~/components/Preview/managePreview'
import { useManageLivePage } from '~/hooks/useManageLivePage'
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
  const navigate = useNavigate()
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
  const { item: portfolio, routeLocalId: seedLocalId, routeUid: seedUid, owned, pendingCount, settled } = publish
  const { pendingDiff, seedPublishState, isPublishedDisplay } = publish.pendingState

  const { property: nameProperty } = useItemProperty({
    propertyName: 'name',
    seedLocalId,
    seedUid,
  })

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

  const handleMoveToTrash = async () => {
    if (!portfolio) return
    if (await moveToTrash('Portfolio', portfolio)) navigate('/portfolios')
  }

  const name = nameProperty?.value != null ? String(nameProperty.value) : undefined

  const livePage = useManageLivePage({
    modelName: 'Portfolio',
    seedLocalId: publish.seedLocalId,
    seedUid: portfolio?.seedUid || seedUid,
    pendingDiff,
    seedPublishState,
  })
  const preview = managePreview({
    modelName: 'Portfolio',
    seedLocalId: publish.seedLocalId,
    seedUid: portfolio?.seedUid || seedUid,
    title: name?.trim() || 'Untitled portfolio',
    livePage,
    hasEdits: pendingCount > 0,
  })

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer className="max-w-6xl">
          <Profiler id="edit.header" onRender={onPerfRender}>
            <ManageHead
              model="Portfolio"
              ids={{
                seedLocalId: portfolio?.seedLocalId || seedLocalId,
                seedUid: portfolio?.seedUid || seedUid,
              }}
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
                  <HandleHeadLine seedUid={portfolio?.seedUid || seedUid} live={!!livePage} />
                </>
              }
              notices={publish.notices}
              actions={
                <PublishHeadActions
                  {...publish.headActions}
                  seedUid={portfolio?.seedUid}
                  kicker="Portfolio · run"
                  title={name}
                  onDetails={toggleDetails}
                  detailsDisabled={!portfolio}
                  viewPageUrl={livePage?.url}
                  preview={preview}
                  trash={{
                    onMoveToTrash: () => void handleMoveToTrash(),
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
