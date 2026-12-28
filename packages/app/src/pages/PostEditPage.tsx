import { FC, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getCorrectId } from '@seedprotocol/sdk'
import { useItem, useItemProperty } from '@seedprotocol/react'
import PageContainer from '~/components/Page/PageContainer'
import TipTap from '~/components/TipTap'
import PostDetailsGuest from '~/components/Post/PostDetailsGuest'
import PublishBylineAsk from '~/components/Post/PublishBylineAsk'
import LiveFact from '~/components/Manage/LiveFact'
import FirstTimeNote from '~/components/Start/FirstTimeNote'
import PublishHeadActions from '~/components/Manage/PublishHeadActions'
import { PublishPendingDiffProvider } from '~/contexts/PublishPendingDiffContext'
import { useManagePublish } from '~/hooks/useManagePublish'
import { usePostLivePage } from '~/hooks/usePostLivePage'
import { usePublicPage } from '~/hooks/usePublicPage'
import { isRecent } from '~/helpers/publicPageProbe'
import { useRestorePostFromTrashFromItem } from '~/hooks/useRestorePostFromTrashOnPublish'
import { easAttestationViewUrl } from '~/helpers/easAttestationUrl'
import { moveToTrash } from '~/helpers/trash'
import { assemblePostArchive } from '~/helpers/postArchive'
import { bylineAskNeeded } from '~/helpers/bylineAsk'
import { relationIds } from '~/helpers/relationIds'
import { previewFact } from '~/components/Preview/managePreview'
import PostPreviewPage from '~/components/Preview/PostPreviewPage'
import { UNNAMED } from '@permapress/imprint'

/**
 * The route keeps this page mounted when only the post changes. Each post gets its own page, so
 * one post's editor, open panels and notices never carry over to the next.
 */
const PostEditPage: FC = () => {
  const { postId } = useParams()
  return <PostEditor key={postId} />
}

const PostEditor: FC = () => {
  const { postId: postIdParam } = useParams()
  const navigate = useNavigate()

  const publish = useManagePublish({
    modelName: 'Post',
    routeId: postIdParam,
    beforePublish: assemblePostArchive,
  })
  const { item: post, routeLocalId: seedLocalId, routeUid: seedUid, owned: isOwned, pendingCount } = publish
  const { pendingDiff, seedPublishState } = publish.pendingState
  const { publishButtonBusy, hasPublishedAnchor } = publish

  useRestorePostFromTrashFromItem(post, publish.seedLocalId)

  const { property: titleProperty, isLoading: titleLoading } = useItemProperty({
    propertyName: 'title',
    seedLocalId,
    seedUid,
  })

  const titleFromItem = (post as unknown as { title?: unknown } | null)?.title
  const title =
    titleProperty?.value != null
      ? String(titleProperty.value)
      : typeof titleFromItem === 'string'
        ? titleFromItem
        : undefined

  const [detailsOpen, setDetailsOpen] = useState(false)

  // Publish asks who wrote a post that names nobody (0249).
  const { property: authorsProperty } = useItemProperty({ propertyName: 'authors', seedLocalId, seedUid })
  const { property: publicationProperty } = useItemProperty({ propertyName: 'publication', seedLocalId, seedUid })
  const publicationRef = getCorrectId(relationIds(publicationProperty?.value)[0] ?? '')
  const { item: publication } = useItem({
    modelName: 'Publication',
    seedLocalId: publicationRef.localId,
    seedUid: publicationRef.uid,
  })
  const askByline = bylineAskNeeded({
    authors: authorsProperty?.value,
    hasPublishedAnchor,
    pendingAuthors: pendingDiff.pendingProperties.find((p) => p.propertyName === 'authors'),
  })

  // A run that finishes in front of the author is the moment the page goes live (0194).
  const wasBusy = useRef(false)
  const [justPublished, setJustPublished] = useState(false)
  useEffect(() => {
    if (wasBusy.current && !publishButtonBusy && hasPublishedAnchor) setJustPublished(true)
    wasBusy.current = publishButtonBusy
  }, [publishButtonBusy, hasPublishedAnchor])

  const livePage = usePostLivePage({
    seedLocalId: publish.seedLocalId,
    seedUid: post?.seedUid || seedUid,
    pendingDiff,
    seedPublishState,
  })
  // A page published in the last half hour may not be on the host yet: ask before linking (0290).
  const { page: publicPage, checkAgain } = usePublicPage({
    seedUid: post?.seedUid || seedUid,
    url: livePage?.url,
    recent: isRecent([publish.liveFact.lastPublishedAt]),
    exact: true,
  })
  const viewPageUrl = publicPage?.state === 'ready' ? publicPage.url : null

  const handleMoveToTrash = async () => {
    if (!post) return
    if (await moveToTrash('Post', post)) navigate('/posts')
  }

  // The head is drawn before the post loads; only the editor waits for it (0213).
  const resolvedLocalId = publish.seedLocalId
  const resolvedUid = post?.seedUid || seedUid
  const titleText = title?.trim()

  const preview = {
    backLabel: 'Editor',
    title: titleText || UNNAMED.Post,
    fact: previewFact(livePage, pendingCount > 0),
    frameTitle: 'Preview of the public post page',
    page: <PostPreviewPage seedLocalId={resolvedLocalId} seedUid={resolvedUid} />,
  }

  return (
    <>
      <PublishPendingDiffProvider value={publish.pendingState}>
        <PageContainer>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <h1
                className={`mb-0 truncate text-[27px] font-extrabold leading-[1.15] tracking-[-0.03em] ${
                  titleText ? 'text-ink' : 'text-ink-3'
                }`}
              >
                {!post || titleLoading ? '\u00a0' : titleText || UNNAMED.Post}
              </h1>
              {publish.notices ? <div className="mt-2 space-y-2">{publish.notices}</div> : null}
              <FirstTimeNote
                noteKey="live"
                block
                align="start"
                when={justPublished && viewPageUrl != null && !publishButtonBusy}
                content={
                  <>
                    <p>
                      <b>Your page is live.</b> Anyone can open it at this address.
                    </p>
                    <p>
                      It’s signed under your account, so anyone can check what was published and when
                      {easAttestationViewUrl(publish.pendingState.explorerUid)
                        ? ': More → View attestation on EAS.'
                        : '.'}
                    </p>
                  </>
                }
              >
                {(describedBy) => (
                  <div aria-describedby={describedBy}>
                    <LiveFact
                      livePage={livePage}
                      {...publish.liveFact}
                      page={publicPage}
                      onCheckAgain={checkAgain}
                    />
                  </div>
                )}
              </FirstTimeNote>
            </div>
            <PublishHeadActions
              {...publish.headActions}
              seedUid={resolvedUid}
              kicker="Post · run"
              title={title}
              onDetails={() => setDetailsOpen(true)}
              detailsDisabled={!post}
              preview={post ? preview : undefined}
              viewPageUrl={viewPageUrl}
              publishAsk={
                post
                  ? {
                      needed: askByline,
                      render: (close, runPublish) => (
                        <PublishBylineAsk
                          postId={publish.seedLocalId}
                          postUid={post.seedUid || seedUid}
                          publicationName={(publication as { name?: string } | undefined)?.name}
                          onPublish={() => {
                            close()
                            runPublish()
                          }}
                          onCancel={close}
                        />
                      ),
                    }
                  : undefined
              }
              trash={{
                onMoveToTrash: () => void handleMoveToTrash(),
                subtitle: 'Removes this post from this device. Anything you’ve published still stands.',
              }}
            />
          </div>

          <div className="mt-8">
            {post ? <TipTap postId={postIdParam as string} editable={isOwned !== false} /> : null}
          </div>
          {post ? (
            <PostDetailsGuest
              open={detailsOpen}
              onOpenChange={setDetailsOpen}
              postId={resolvedLocalId}
              postUid={resolvedUid || ''}
            />
          ) : null}
        </PageContainer>
      </PublishPendingDiffProvider>
    </>
  )
}

export default PostEditPage
