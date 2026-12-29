import React, { FC } from 'react'
import { UNNAMED } from '@permapress/imprint'
import PageContainer from '~/components/Page/PageContainer'
import ManageHead, { focusField } from '~/components/Manage/ManageHead'
import ClaimedBylines from '~/components/Identity/ClaimedBylines'
import IdentityForm from '~/components/Identity/IdentityForm'
import { useParams } from 'react-router'
import PublishHeadActions from '~/components/Manage/PublishHeadActions'
import { useManagePublish } from '~/hooks/useManagePublish'
import { useManageHead } from '~/hooks/useManageHead'
import { PublishPendingDiffProvider } from '~/contexts/PublishPendingDiffContext'
import LiveFact from '~/components/Manage/LiveFact'
import HandleHeadLine from '~/components/Handles/HandleHeadLine'
import { sealDraftAccent } from '~/helpers/sealDraftAccent'

const IdentityPage: FC = () => {
  const params = useParams()
  const { identityId } = params

  const publish = useManagePublish({
    modelName: 'Identity',
    routeId: identityId,
    beforePublish: sealDraftAccent,
  })
  const { item: identity, pendingCount } = publish
  const { isPublishedDisplay } = publish.pendingState
  // The head is drawn before the identity loads; only the form waits for it (0213).
  const { seedUid, livePage, preview, name: displayName, onMoveToTrash } = useManageHead('Identity', publish)

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer className="max-w-6xl">
          <ManageHead
            model="Identity"
            ids={{ seedLocalId: publish.seedLocalId, seedUid }}
            sealed={isPublishedDisplay && pendingCount === 0}
            onSelectText={(field) => focusField(field === 'name' ? 'displayName' : 'profile')}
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
                kicker="Identity · run"
                title={displayName}
                viewPageUrl={livePage?.url}
                preview={preview}
                trash={{
                  onMoveToTrash,
                  subtitle: 'Removes this name from this device. The public record stands.',
                }}
              />
            }
          />

          <div className="mx-auto max-w-[720px] px-5 sm:px-8">
            {identityId && identity ? <IdentityForm key={identityId} identity={identity} /> : null}
            {seedUid && isPublishedDisplay ? (
              <ClaimedBylines key={seedUid} identityUid={seedUid} name={displayName || UNNAMED.Identity} />
            ) : null}
          </div>
        </PageContainer>
      </PublishPendingDiffProvider>
    </>
  )
}

export default IdentityPage
