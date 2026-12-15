import React, { FC } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import PublicationEditForm from '~/components/Publication/PublicationEditForm'
import ManageHead, { focusField } from '~/components/Manage/ManageHead'
import PublishHeadActions from '~/components/Manage/PublishHeadActions'
import { useParams } from 'react-router'
import { useManagePublish } from '~/hooks/useManagePublish'
import { useManageHead } from '~/hooks/useManageHead'
import { PublishPendingDiffProvider } from '~/contexts/PublishPendingDiffContext'
import LiveFact from '~/components/Manage/LiveFact'
import HandleHeadLine from '~/components/Handles/HandleHeadLine'
import { sealDraftAccent } from '~/helpers/sealDraftAccent'

const PublicationEditPage: FC = () => {
  const params = useParams()
  const { publicationId: publicationIdParam } = params

  const publish = useManagePublish({
    modelName: 'Publication',
    routeId: publicationIdParam,
    beforePublish: sealDraftAccent,
  })
  const { pendingCount } = publish
  const { isPublishedDisplay } = publish.pendingState
  const { seedUid, livePage, preview, name, onMoveToTrash } = useManageHead('Publication', publish)

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer className="max-w-6xl">
          <ManageHead
            model="Publication"
            ids={{ seedLocalId: publish.seedLocalId, seedUid }}
            address={livePage?.address}
            sealed={isPublishedDisplay && pendingCount === 0}
            onSelectText={(field) => focusField(field === 'name' ? 'name' : 'description')}
            fact={
              <>
                <LiveFact livePage={livePage} {...publish.liveFact} />
                <HandleHeadLine seedUid={seedUid} live={!!livePage} />
              </>
            }
            notices={publish.notices}
            actions={
              <PublishHeadActions
                {...publish.headActions}
                seedUid={seedUid}
                kicker="Publication · run"
                title={name}
                viewPageUrl={livePage?.url}
                preview={preview}
                trash={{
                  onMoveToTrash,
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
