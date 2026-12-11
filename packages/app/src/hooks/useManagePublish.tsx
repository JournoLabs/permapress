import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { getCorrectId, type Item } from '@seedprotocol/sdk'
import { useItem } from '@seedprotocol/react'
import { useItemPublishStatus, type PublishMode } from '@seedprotocol/publish'
import { useActiveWallet } from 'thirdweb/react'
import { buttonVariants } from '~/components/ui/button'
import { SIGN_IN_TITLE, useImprintSignIn } from '~/components/Wallet/ImprintConnectButton'
import { settleOrphanedAttempts } from '~/helpers/attestationFailure'
import { hasPublishedAnchorForPatch } from '~/helpers/easAttestationUrl'
import { requestPublishPendingDiffRefresh } from '~/helpers/requestPublishPendingDiffRefresh'
import { PUBLISH_REFUSAL_MESSAGES } from '~/helpers/startPublish'
import { useIsItemOwned } from '~/hooks/useIsItemOwned'
import { usePortfolioPublishGraph } from '~/hooks/usePortfolio'
import { usePublishHandler } from '~/hooks/usePublishHandler'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'

type Options = {
  modelName: 'Post' | 'Publication' | 'Identity' | 'Portfolio'
  /** The route's id: a seedLocalId or a seed uid. */
  routeId: string | undefined
  /** Brings derived values up to date before anything is read for upload (a Post's archive, 0174). */
  beforePublish?: (item: Item<any>) => Promise<void>
  /**
   * A portfolio's published sections and clips with edits: counted with its own, estimated and
   * published first (0205). Their walk and the diff are held while the Publish runs.
   */
  publishEditedChildren?: boolean
}

/**
 * The publish wiring an edit page shares: the item, its run, ownership and pending edits, the
 * head's Publish slot, the live fact and the notices. Publish while signed out opens sign-in
 * (0195); signing in is not consent, so the author presses Publish again.
 */
export function useManagePublish({ modelName, routeId, beforePublish, publishEditedChildren = false }: Options) {
  const { localId: routeLocalId, uid: routeUid } = getCorrectId(routeId ?? '')
  // Seed's hook types the item as IItem; the publish calls take the Item it is.
  const item = useItem({ modelName, seedLocalId: routeLocalId, seedUid: routeUid }).item as
    | Item<any>
    | undefined

  /** Publish machines and DB rows are keyed by short `seedLocalId`; UID-only routes omit it until the item loads. */
  const seedLocalId = routeLocalId || item?.seedLocalId || ''

  // Since 0.7.13 `isActive` is false once the run's value is terminal; a run awaiting Retry stays active.
  const { latestRecord, isActive: publishWorkActive, publishValue } = useItemPublishStatus(seedLocalId || undefined)

  // Null while checking: a check that hasn't finished is not a refusal (0213).
  const owned = useIsItemOwned(item)
  const canPublish = owned === true

  const pendingState = usePublishPendingDiff({
    seedLocalId: seedLocalId || undefined,
    seedUid: routeUid ?? item?.seedUid,
    hold: publishEditedChildren && publishWorkActive,
  })
  const { pendingDiff, pendingValueChangeCount, pendingDiffLoading, refreshPendingDiff, seedPublishState } =
    pendingState

  useEffect(() => {
    if (latestRecord?.completedAt != null) {
      void refreshPendingDiff()
      requestPublishPendingDiffRefresh({ seedLocalId: seedLocalId || undefined })
    }
  }, [latestRecord?.completedAt, refreshPendingDiff, seedLocalId])

  const hasPublishedAnchor = hasPublishedAnchorForPatch({
    isPublishedDisplay: pendingState.isPublishedDisplay,
    itemOrRouteSeedUid: item?.seedUid ?? routeUid,
  })

  const publishGraph = usePortfolioPublishGraph(publishEditedChildren ? item : null, {
    hold: publishWorkActive,
  })
  const editedChildren = publishEditedChildren ? (publishGraph.editedPublished as Item<any>[]) : undefined
  const publishGraphLoading = publishEditedChildren && publishGraph.loading
  const pendingCount =
    pendingValueChangeCount + (publishEditedChildren ? publishGraph.editedPublishedChangeCount : 0)
  const diffLoading = pendingDiffLoading || publishGraphLoading
  const patchBlockedByNoPending = hasPublishedAnchor && !diffLoading && pendingCount === 0

  const account = useActiveWallet()?.getAccount()
  const getAddressForPublish = useCallback(async () => account?.address ?? null, [account?.address])

  const { handlePublish, isPublishStarting, publishError, publishErrorDetail, clearPublishError } = usePublishHandler({
    item,
    modelName,
    seedLocalId,
    activeAccount: account,
    getAddressForPublish,
    isPublishActive: publishWorkActive,
    beforePublish,
    patchGuard: {
      hasPublishedAnchor,
      ownPendingCount: publishEditedChildren ? pendingValueChangeCount : undefined,
    },
    patchBlockedByNoPending,
    publishFirst: editedChildren,
    onPublishStarted: () => {
      void refreshPendingDiff()
      if (publishEditedChildren) void publishGraph.refresh()
    },
  })

  const { signIn } = useImprintSignIn()
  /** The last Publish pressed, so Publish anyway repeats it. */
  const lastPublish = useRef<{ publishMode: PublishMode; upload?: { confirmUpload?: boolean } } | null>(null)
  const publish = (publishMode: PublishMode, upload?: { confirmUpload?: boolean }) => {
    lastPublish.current = { publishMode, upload }
    if (!account?.address) {
      void signIn(`${SIGN_IN_TITLE} to publish`)
      return
    }
    void handlePublish(publishMode, upload)
  }

  const publishButtonBusy = publishWorkActive || isPublishStarting
  const publishDisabled = publishButtonBusy || !canPublish || patchBlockedByNoPending
  // A published item shows Publish only with edits, so it waits for the diff; a draft holds the
  // slot while ownership is checked (0213). 0076: never leave a disabled Publish as the only
  // message when there is nothing to publish.
  const publishKnown = !hasPublishedAnchor || !diffLoading
  const showPublishPill =
    canPublish && (publishButtonBusy || (publishKnown && !patchBlockedByNoPending))
  const settled = !!item && !diffLoading

  /**
   * An open attempt with no run left to check it: its run was deleted or stopped (0275). Publish
   * anyway has Seed settle it from the chain, gives it up only if the chain can't say, and publishes
   * again.
   */
  const orphanedAttempt = publishError === 'attempt_open' && latestRecord?.status !== 'in_progress'
  const [publishingAnyway, setPublishingAnyway] = useState(false)
  const publishAnyway = async () => {
    const last = lastPublish.current
    if (!seedLocalId || !last) return
    if (!account?.address) {
      void signIn(`${SIGN_IN_TITLE} to publish`)
      return
    }
    setPublishingAnyway(true)
    try {
      if (!(await settleOrphanedAttempts(seedLocalId, account.address))) return
      clearPublishError()
      publish(last.publishMode, last.upload)
    } finally {
      setPublishingAnyway(false)
    }
  }

  // Errors and the refusal only; the fact is the head's status (0213).
  const notices: ReactNode =
    publishError || publishErrorDetail || owned === false ? (
      <>
        {publishError && !orphanedAttempt && (
          <p className="text-sm text-danger" role="alert">
            {PUBLISH_REFUSAL_MESSAGES[publishError]}
          </p>
        )}
        {orphanedAttempt && (
          <div className="text-sm text-ink-2" role="alert">
            <p>
              Your last publish of this didn’t finish, and we can’t tell whether it went through.
              Click <b className="text-ink">Publish anyway</b> to start over. If the last one did go
              through, this version will be published twice.
            </p>
            <button
              type="button"
              className={`${buttonVariants({ variant: 'outline', size: 'chip' })} mt-2`}
              onClick={() => void publishAnyway()}
              disabled={publishingAnyway || publishButtonBusy}
            >
              Publish anyway
            </button>
          </div>
        )}
        {publishErrorDetail && (
          <p className="text-sm text-danger" role="alert">
            {publishErrorDetail}
          </p>
        )}
        {owned === false && (
          <p className="text-sm text-ink-2" role="status">
            Only the item owner can publish.
          </p>
        )}
      </>
    ) : null

  return {
    item,
    seedLocalId,
    routeLocalId,
    routeUid,
    owned,
    pendingState,
    pendingCount,
    hasPublishedAnchor,
    publishButtonBusy,
    settled,
    notices,
    /** For a profile's marks (PortfolioEditPage). */
    trace: { pendingDiffLoading, publishGraphLoading, publishValue, isPublishStarting },
    /** PublishHeadActions' publish props; the page adds the rest. */
    headActions: {
      item,
      publishedFirst: editedChildren,
      seedLocalId,
      canPublish,
      publishDisabled,
      showPublishPill,
      publishPending: !!item && owned === null && !hasPublishedAnchor,
      publishButtonBusy,
      isStarting: isPublishStarting && !publishWorkActive,
      hasPublishedAnchor,
      onPublish: (upload?: { confirmUpload?: boolean }) => publish('patch', upload),
      onNewVersion: (upload?: { confirmUpload?: boolean }) => publish('new_version', upload),
    },
    /** LiveFact's props but the live page, which the page resolves. */
    liveFact: {
      hasPublishedAnchor,
      revokedAt: seedPublishState.revokedAt,
      lastPublishedAt: seedPublishState.lastAttestedAtMs ?? pendingDiff.lastVersionPublishedAt ?? null,
      hasEdits: pendingCount > 0,
      publishing: publishButtonBusy,
      settled,
    },
  }
}
