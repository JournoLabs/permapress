import React, { FC } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import ManageHead, { focusField } from '~/components/Manage/ManageHead'
import IdentityForm from '~/components/Identity/IdentityForm'
import { useNavigate, useParams } from 'react-router'
import { useItemProperty } from '@seedprotocol/react'
import { useSelector } from '@xstate/react'
import { moveToTrash } from '~/helpers/trash'
import PublishHeadActions from '~/components/Manage/PublishHeadActions'
import { useManagePublish } from '~/hooks/useManagePublish'
import { PublishPendingDiffProvider } from '~/contexts/PublishPendingDiffContext'
import LiveFact from '~/components/Manage/LiveFact'
import HandleHeadLine from '~/components/Handles/HandleHeadLine'
import { managePreview } from '~/components/Preview/managePreview'
import { useManageLivePage } from '~/hooks/useManageLivePage'
import { sealDraftAccent } from '~/helpers/sealDraftAccent'

const IdentityPage: FC = () => {
  const params = useParams()
  const { identityId } = params
  const navigate = useNavigate()

  const publish = useManagePublish({
    modelName: 'Identity',
    routeId: identityId,
    beforePublish: sealDraftAccent,
  })
  const { item: identity, routeLocalId: seedLocalId, routeUid: seedUid, pendingCount } = publish
  const { pendingDiff, seedPublishState, isPublishedDisplay } = publish.pendingState

  const { property: displayNameProperty } = useItemProperty({
    propertyName: 'displayName',
    seedLocalId,
    seedUid,
  })

  const seedUidFromService = useSelector(
    (identity as { getService?: () => unknown })?.getService?.() as Parameters<typeof useSelector>[0],
    (snapshot: { context?: { seedUid?: string } }) => {
      if (!snapshot || !snapshot.context) return undefined
      return snapshot.context.seedUid
    },
  )

  const resolvedSeedUid = seedUidFromService || identity?.seedUid || seedUid
  const livePage = useManageLivePage({
    modelName: 'Identity',
    seedLocalId: publish.seedLocalId,
    seedUid: resolvedSeedUid,
    pendingDiff,
    seedPublishState,
  })

  const handleMoveToTrash = async () => {
    if (!identity) return
    if (await moveToTrash('Identity', identity)) navigate('/identities')
  }

  // The head is drawn before the identity loads; only the form waits for it (0213).
  const displayName =
    (typeof displayNameProperty?.value === 'string' ? displayNameProperty.value : undefined) ||
    (identity as { displayName?: string } | undefined)?.displayName
  const preview = managePreview({
    modelName: 'Identity',
    seedLocalId: publish.seedLocalId,
    seedUid: resolvedSeedUid,
    title: displayName || 'New Identity',
    livePage,
    hasEdits: pendingCount > 0,
  })

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer className="max-w-6xl">
          <ManageHead
            model="Identity"
            ids={{ seedLocalId: publish.seedLocalId, seedUid: resolvedSeedUid }}
            sealed={isPublishedDisplay && pendingCount === 0}
            onSelectText={(field) => focusField(field === 'name' ? 'displayName' : 'profile')}
            fact={
              <>
                <LiveFact livePage={livePage} {...publish.liveFact} />
                <HandleHeadLine seedUid={resolvedSeedUid} live={!!livePage} />
              </>
            }
            notices={publish.notices}
            actions={
              <PublishHeadActions
                {...publish.headActions}
                seedUid={seedUidFromService}
                kicker="Identity · run"
                title={displayName}
                viewPageUrl={livePage?.url}
                preview={preview}
                trash={{
                  onMoveToTrash: () => void handleMoveToTrash(),
                  subtitle: 'Removes this name from this device. The public record stands.',
                }}
              />
            }
          />

          <div className="mx-auto max-w-[720px] px-5 sm:px-8">
            {identityId && identity ? <IdentityForm key={identityId} identity={identity} /> : null}
          </div>
        </PageContainer>
      </PublishPendingDiffProvider>
    </>
  )
}

export default IdentityPage
