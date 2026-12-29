import type { FC } from 'react'
import { UNNAMED } from '@permapress/imprint'
import FeedMapPublishConfirm from '~/components/Feed/FeedMapPublishConfirm'
import HeldReleaseDialog from '~/components/Feed/HeldReleaseDialog'
import SamplePageGuest from '~/components/Feed/SamplePageGuest'
import { RUN_KINDS } from '~/helpers/runKinds'
import type { useFeedAuthors } from '~/hooks/useFeedAuthors'
import type { useFeedMapPersist } from '~/hooks/useFeedMapPersist'
import type { usePublicationChoice } from '~/hooks/usePublicationChoice'
import type { useSampleGuest } from '~/hooks/useSampleGuest'

type Props = {
  guest: ReturnType<typeof useSampleGuest>['guest']
  publication: Pick<ReturnType<typeof usePublicationChoice>, 'displayName' | 'accent' | 'selectedPublication'>
  authors: ReturnType<typeof useFeedAuthors>
  persist: ReturnType<typeof useFeedMapPersist>
  busy: boolean
}

/** The dialogs both layouts share: Run test's guest, the confirms and the held-items ask. */
const FeedMapDialogs: FC<Props> = ({ guest, publication, authors, persist, busy }) => (
  <>
    <SamplePageGuest
      {...guest}
      publicationName={publication.displayName || UNNAMED.Publication}
      publicationAccent={publication.accent}
      publication={publication.selectedPublication}
    />
    <FeedMapPublishConfirm
      open={Boolean(authors.authorPublish)}
      copy={authors.authorPublish?.copy ?? null}
      items={authors.authorPublishItems}
      busy={busy}
      run={authors.authorRun}
      needs={RUN_KINDS['feed-map-authors']!.needs}
      liveStepIndex={authors.publishStepIndex}
      onCancel={authors.cancelAuthorPublish}
      onConfirm={() => void authors.confirmAuthorPublish()}
      onHide={authors.hideAuthorPublish}
      onDone={authors.doneAuthorPublish}
      onRetry={authors.retryAuthorPublish}
    />
    <HeldReleaseDialog
      ask={authors.releaseAsk}
      busy={authors.releasing}
      onPublishOne={(runId) => void authors.releaseHeld({ runId })}
      onPublishAll={(names) => void authors.releaseHeld({ names })}
      onNotNow={authors.dismissRelease}
    />
    <FeedMapPublishConfirm
      open={Boolean(persist.confirmCopyState?.needsConfirm && persist.confirmIntent)}
      copy={persist.confirmCopyState}
      items={persist.confirmEstimateItems}
      busy={busy}
      run={persist.confirmRun}
      needs={RUN_KINDS['feed-map-close']!.needs}
      liveStepIndex={persist.publishStepIndex}
      onHide={persist.hideConfirm}
      onDone={persist.cancelConfirm}
      onRetry={persist.retryConfirm}
      onCancel={() => {
        if (busy) return
        persist.cancelConfirm()
      }}
      onConfirm={() => {
        if (!persist.confirmIntent) return
        void persist.finishPersist(
          persist.confirmIntent,
          persist.confirmCopyState?.records ?? persist.unsealedRecords,
          true,
        )
      }}
    />
  </>
)

export default FeedMapDialogs
