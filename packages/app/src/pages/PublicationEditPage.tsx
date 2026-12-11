import React, { FC } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import PublicationEditForm from '~/components/Publication/PublicationEditForm'
import ManageHead, { focusField } from '~/components/Manage/ManageHead'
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

const PublicationEditPage: FC = () => {
  const params = useParams()
  const { publicationId: publicationIdParam } = params
  const navigate = useNavigate()

  const publish = useManagePublish({
    modelName: 'Publication',
    routeId: publicationIdParam,
    beforePublish: sealDraftAccent,
  })
  const { item: publication, routeLocalId: seedLocalId, routeUid: seedUid, pendingCount } = publish
  const { pendingDiff, seedPublishState, isPublishedDisplay } = publish.pendingState

  const { property: nameProperty } = useItemProperty({
    propertyName: 'name',
    seedLocalId,
    seedUid,
  })

  const handleMoveToTrash = async () => {
    if (!publication) return
    if (await moveToTrash('Publication', publication)) navigate('/publications')
  }

  const name = nameProperty?.value != null ? String(nameProperty.value) : undefined
  const headIds = {
    seedLocalId: publication?.seedLocalId || seedLocalId,
    seedUid: publication?.seedUid || seedUid,
  }

  const livePage = useManageLivePage({
    modelName: 'Publication',
    seedLocalId: publish.seedLocalId,
    seedUid: publication?.seedUid || seedUid,
    pendingDiff,
    seedPublishState,
  })
  const preview = managePreview({
    modelName: 'Publication',
    seedLocalId: publish.seedLocalId,
    seedUid: publication?.seedUid || seedUid,
    title: name?.trim() || 'Untitled Publication',
    livePage,
    hasEdits: pendingCount > 0,
  })

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer className="max-w-6xl">
          <ManageHead
            model="Publication"
            ids={headIds}
            address={livePage?.address}
            sealed={isPublishedDisplay && pendingCount === 0}
            onSelectText={(field) => focusField(field === 'name' ? 'name' : 'description')}
            fact={
              <>
                <LiveFact livePage={livePage} {...publish.liveFact} />
                <HandleHeadLine seedUid={publication?.seedUid || seedUid} live={!!livePage} />
              </>
            }
            notices={publish.notices}
            actions={
              <PublishHeadActions
                {...publish.headActions}
                seedUid={publication?.seedUid}
                kicker="Publication · run"
                title={name}
                viewPageUrl={livePage?.url}
                preview={preview}
                trash={{
                  onMoveToTrash: () => void handleMoveToTrash(),
                  subtitle: 'This address stops resolving here. Its posts stay on the permanent record.',
                }}
              />
            }
          />

          <div className="mx-auto max-w-[720px] px-5 sm:px-8">
            {publicationIdParam && (
              <PublicationEditForm publicationId={publicationIdParam} />
            )}
          </div>
        </PageContainer>
      </PublishPendingDiffProvider>
    </>
  )
}

export default PublicationEditPage
