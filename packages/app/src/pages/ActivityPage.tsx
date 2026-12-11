import type { FC } from 'react'
import { useCallback, useMemo } from 'react'
import { usePublishProcessesState, clearCompletedPublishProcesses } from '@seedprotocol/publish'
import { useEasSyncProcessesState } from '@seedprotocol/react'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import ListStatus from '~/components/Page/ListStatus'
import ActivityListItem from '~/components/Activity/ActivityListItem'
import { Button } from '~/components/ui/button'
import { FileText } from 'lucide-react'
import { activityListKey, easSyncActivities, publishActivities } from '~/helpers/activityProcesses'
import AppRunsSection from '~/components/Running/AppRunsSection'

const ActivityPage: FC = () => {
  const { records: publishRecords, nonActiveCount } = usePublishProcessesState()
  const { records: easSyncRecords } = useEasSyncProcessesState()

  const handleClearCompleted = useCallback(async () => {
    await clearCompletedPublishProcesses()
  }, [])

  const runRecords = useMemo(() => publishActivities(publishRecords), [publishRecords])
  const syncRecords = useMemo(() => easSyncActivities(easSyncRecords), [easSyncRecords])

  const hasNonActive = (nonActiveCount ?? 0) > 0
  const isLoading = publishRecords === undefined || easSyncRecords === undefined
  const hasRuns = runRecords.length > 0
  const hasSync = syncRecords.length > 0

  return (
    <PageContainer>
      <PageHeader
        title="Runs"
        description="Publish runs for posts, identities, and publications. Click a row for details."
      />
      <ListStatus message={isLoading ? 'Loading runs…' : null} />
      <div className="space-y-10">
        {hasNonActive && (
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={handleClearCompleted}>
              Clear completed ({nonActiveCount})
            </Button>
          </div>
        )}

        {!isLoading && !hasRuns && (
          <div className="flex flex-col items-center justify-center border border-dashed border-line py-16 text-center">
            <FileText className="h-12 w-12 text-ink-3" aria-hidden />
            <h3 className="mt-4 text-sm font-medium text-ink">No runs yet</h3>
            <p className="mt-2 max-w-sm text-sm text-ink-3">
              Publish starts a run of a snapshot. Runs appear here while they work and after they finish.
            </p>
          </div>
        )}

        {!isLoading && hasRuns && (
          <section aria-label="Publish runs" className="space-y-3">
            {runRecords.map((record) => (
              <ActivityListItem key={activityListKey(record)} activity={record} />
            ))}
          </section>
        )}

        <AppRunsSection />

        {!isLoading && hasSync && (
          <section aria-label="EAS sync" className="space-y-3 border-t border-rule pt-8">
            <div>
              <h2 className="text-sm font-semibold text-ink-2">EAS sync</h2>
              <p className="mt-1 text-xs text-ink-3">
                Background attestation sync — separate from publish runs.
              </p>
            </div>
            {syncRecords.map((record) => (
              <ActivityListItem key={activityListKey(record)} activity={record} />
            ))}
          </section>
        )}
      </div>
    </PageContainer>
  )
}

export default ActivityPage
