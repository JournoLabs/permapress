import type { FC } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useItems } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { resolveAccent, shortenHex } from '@permapress/imprint'
import ArrivingRow from '~/components/Page/ArrivingRow'
import EmptyList from '~/components/Page/EmptyList'
import ListStatus from '~/components/Page/ListStatus'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import FeedPipelineListItem, {
  FeedMapDraftListItem,
} from '~/components/Feed/FeedPipelineListItem'
import { Button, underlineActionClass } from '~/components/ui/button'
import { RepublishSiteDialog } from '~/components/Republish/RepublishStart'
import { useFeature } from '~/helpers/features'
import { useBillingSession } from '~/billing/BillingSessionContext'
import {
  draftDeleteKey,
  pipelineDeleteKey,
  startDeleteDraft,
  startDeletePipeline,
  useAutoPublishDeletes,
} from '~/helpers/autoPublishDelete'
import { listedFeedMapDrafts, listFeedMapDrafts, type FeedMapDraft } from '~/helpers/feedMapDraft'
import { AUTOMATION_STILL_CONNECTED_FACT } from '~/helpers/feedPipelineFacts'
import {
  fetchAutomationGrant,
  fetchFeedPipelines,
  type FeedPipelineResponse,
} from '~/helpers/autoPublishApi'
import { isInTrash, useTrashItems } from '~/helpers/trash'
import { useDisconnectAutomation } from '~/hooks/useDisconnectAutomation'
import { useFeedMapStatus } from '~/hooks/useFeedMapStatus'
import { useListMotion } from '~/hooks/useListMotion'
import { usePremiumEntitlement } from '~/hooks/usePremiumEntitlement'
import { useAutomationHold } from '~/hooks/useRunHold'
import { settingsPath } from '~/pages/settingsTabs'

type PublicationRow = IItem<any> & {
  name?: string
  seedUid?: string
  seedLocalId?: string
}

type ListRow = { id: string; draft: FeedMapDraft } | { id: string; pipeline: FeedPipelineResponse }

const listRowId = (row: ListRow) => row.id

/**
 * List of Django-backed feed pipelines for the wallet (many per publication).
 */
const AutoPublishPage: FC = () => {
  const navigate = useNavigate()
  const { billingEnabled, isPremium, loading: entitlementLoading } = usePremiumEntitlement()
  const { ensureSession, sessionAddress } = useBillingSession()
  const trash = useTrashItems()
  const walletLower = sessionAddress ?? ''

  const { items: publications } = useItems({
    modelName: 'Publication',
    includeEas: true,
    addressFilter: 'owned',
  })

  const publicationRows = useMemo(() => {
    return ((publications ?? []) as unknown as PublicationRow[]).filter(
      (p) => !isInTrash('Publication', p, trash),
    )
  }, [publications, trash])

  const nameByUid = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of publicationRows) {
      if (p.seedUid) map.set(p.seedUid, p.name?.trim() || '')
    }
    return map
  }, [publicationRows])

  // The title's colour as the Publications list draws it, with its sealed accent.
  const accentFor = useCallback(
    (seedUid?: string, seedLocalId?: string) => {
      const row = publicationRows.find(
        (p) => (seedUid && p.seedUid === seedUid) || (seedLocalId && p.seedLocalId === seedLocalId),
      )
      return resolveAccent('publication', {
        seedUid: row?.seedUid ?? seedUid,
        seedLocalId: row?.seedLocalId ?? seedLocalId,
        accent: (row as { accent?: unknown } | undefined)?.accent,
      })
    },
    [publicationRows],
  )

  const drafts = useMemo(() => listFeedMapDrafts(walletLower), [walletLower])

  // Re-publish a site (plan 4): the redesign only, beside Map a feed (call 1).
  const archiveMigration = useFeature('archive-migration')
  const redesign = useFeature('auto-publish-redesign')
  const republishOn = archiveMigration && redesign
  const [republishOpen, setRepublishOpen] = useState(false)
  // Only a published title can take a Re-publish: the server checks its attestation.
  const republishPublications = useMemo(
    () =>
      publicationRows
        .filter((p): p is PublicationRow & { seedUid: string } => Boolean(p.seedUid))
        .map((p) => ({ seedUid: p.seedUid, name: p.name?.trim() || shortenHex(p.seedUid) })),
    [publicationRows],
  )

  const [pipelines, setPipelines] = useState<FeedPipelineResponse[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [automationActive, setAutomationActive] = useState(false)
  const visibleDrafts = useMemo(() => listedFeedMapDrafts(drafts, pipelines), [drafts, pipelines])
  const deletes = useAutoPublishDeletes()
  const status = useFeedMapStatus({ ensureSession, noteSupportRefusal: null })
  const disconnectAutomation = useDisconnectAutomation(status)
  const automationHold = useAutomationHold()

  const draftName = useCallback(
    (draft: (typeof drafts)[number]) => {
      if (draft.publicationSeedUid) {
        const named = nameByUid.get(draft.publicationSeedUid)
        if (named) return named
      }
      if (draft.publicationLocalId) {
        const row = publicationRows.find((p) => p.seedLocalId === draft.publicationLocalId)
        if (row?.name?.trim()) return row.name.trim()
      }
      return ''
    },
    [nameByUid, publicationRows],
  )

  const load = useCallback(async () => {
    setError(null)
    setLoading(true)
    try {
      const token = await ensureSession()
      if (!token) {
        setError('Sign in to billing to manage feeds.')
        setPipelines([])
        return
      }
      const [list, grant] = await Promise.all([
        fetchFeedPipelines(token),
        // Only the empty list reads this (0158); a failed read mustn't take the list with it.
        fetchAutomationGrant(token).catch(() => null),
      ])
      setPipelines(list)
      setAutomationActive(grant?.status === 'active' && !grant.needsEnroll)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setPipelines([])
    } finally {
      setLoading(false)
    }
  }, [ensureSession])

  useEffect(() => {
    if (!billingEnabled || entitlementLoading || !isPremium) return
    void load()
  }, [billingEnabled, entitlementLoading, isPremium, load])

  const handleCreateFeedMap = useCallback(() => {
    navigate('/auto-publish/new')
  }, [navigate])

  // Rows stay up while a reload runs; only the empty state waits for it (0164).
  const loaded = pipelines !== null
  const listRows = useMemo<ListRow[]>(() => {
    const rows: ListRow[] = [
      ...(loaded ? visibleDrafts : []).map((draft) => ({
        id: draftDeleteKey(draft.draftId),
        draft,
      })),
      ...(error ? [] : pipelines ?? []).map((pipeline) => ({
        id: pipelineDeleteKey(pipeline.id),
        pipeline,
      })),
    ]
    return rows.filter((row) => !deletes.gone.has(row.id))
  }, [deletes.gone, error, loaded, pipelines, visibleDrafts])
  const motion = useListMotion(listRows, listRowId, loaded)

  if (!billingEnabled || (!entitlementLoading && !isPremium)) {
    return <Navigate to={settingsPath('premium')} replace />
  }

  if (entitlementLoading) {
    return (
      <PageContainer>
        <PageHeader title="Auto-publish" description="Checking subscription…" />
      </PageContainer>
    )
  }

  const hasPipelines = listRows.some((row) => 'pipeline' in row)
  // Drafts are local, so they stay listed when the pipelines read fails.
  const hasRows = listRows.length > 0

  const republishButton = republishOn ? (
    <Button type="button" variant="outline" onClick={() => setRepublishOpen(true)}>
      Re-publish a site
    </Button>
  ) : null

  const createButton = (
    <div className="flex flex-wrap items-center gap-2">
      {republishButton}
      <Button
        type="button"
        variant={hasPipelines ? 'outline' : 'default'}
        onClick={handleCreateFeedMap}
      >
        Map a feed
      </Button>
    </div>
  )

  return (
    <PageContainer>
      <PageHeader
        title="Auto-publish"
        description="Map an RSS feed to a publication. Save paused, Run test, then Turn on."
        actions={hasRows ? createButton : undefined}
      />
      <ListStatus message={loading ? 'Loading feeds…' : null} />
      <div className="border-t border-rule">
        {error && !loading ? (
          <div className="rounded-lg bg-danger-soft p-4 text-sm text-danger" role="alert">
            {error}
          </div>
        ) : null}
        {motion.rows.map((row) => (
          <ArrivingRow
            key={row.id}
            delayMs={motion.arrivals.get(row.id)}
            leaving={motion.leaving.has(row.id)}
            onLeft={() => motion.onLeft(row.id)}
          >
            {'draft' in row ? (
              <FeedMapDraftListItem
                draftId={row.draft.draftId}
                publicationName={draftName(row.draft)}
                feedUrl={row.draft.feedUrl}
                publicationSeedUid={row.draft.publicationSeedUid}
                accent={accentFor(row.draft.publicationSeedUid, row.draft.publicationLocalId)}
                pending={deletes.pending.has(row.id)}
                onDelete={() => startDeleteDraft({ walletLower, draftId: row.draft.draftId })}
              />
            ) : (
              <FeedPipelineListItem
                pipeline={row.pipeline}
                publicationName={nameByUid.get(row.pipeline.publicationSeedUid)}
                accent={accentFor(row.pipeline.publicationSeedUid)}
                pending={deletes.pending.has(row.id)}
                onDelete={() =>
                  startDeletePipeline({
                    ensureSession,
                    walletLower,
                    pipeline: row.pipeline,
                    title:
                      nameByUid.get(row.pipeline.publicationSeedUid) ||
                      shortenHex(row.pipeline.publicationSeedUid),
                  })
                }
              />
            )}
          </ArrivingRow>
        ))}
        {/* 0168: the empty state waits until the last leaving row has gone. */}
        {loaded && !loading && !error && !hasRows && motion.leaving.size === 0 ? (
          <EmptyList
            title="No feeds yet."
            lede="Point a publication at an RSS feed and map its fields to posts. Turn on starts the pipeline."
          >
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={handleCreateFeedMap}
                size="verb"
              >
                Map a feed
              </Button>
              {republishButton}
            </div>
          </EmptyList>
        ) : null}
        {/* The grant isn't per feed, and the feed map page was the only way to this verb (0158). */}
        {loaded && !loading && !error && !hasRows && motion.leaving.size === 0 && automationActive ? (
          <p className="px-1 pb-7 text-[12.5px] text-ink-3 sm:px-0">
            {AUTOMATION_STILL_CONNECTED_FACT}{' '}
            {automationHold?.disconnect ?? (
              <button
                type="button"
                disabled={status.busy}
                className={underlineActionClass}
                onClick={() =>
                  void disconnectAutomation(async () => {
                    setAutomationActive(false)
                    status.setStatusNote('Publish automation disconnected.')
                  })
                }
              >
                Disconnect automation
              </button>
            )}
          </p>
        ) : null}
        {status.statusNote ? (
          <p className="px-1 pb-7 text-[12.5px] text-ink-3 sm:px-0" role="status">
            {status.statusNote}
          </p>
        ) : null}
        {status.error ? (
          <p className="px-1 pb-7 text-[12.5px] text-ink-3 sm:px-0" role="alert">
            {status.error}
          </p>
        ) : null}
      </div>
      {republishOn ? (
        <RepublishSiteDialog
          open={republishOpen}
          onOpenChange={setRepublishOpen}
          publications={republishPublications}
          noPublications="Publish a publication first: a Re-publish publishes into one."
        />
      ) : null}
    </PageContainer>
  )
}

export default AutoPublishPage
