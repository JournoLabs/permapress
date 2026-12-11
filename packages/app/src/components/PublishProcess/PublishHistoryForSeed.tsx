import { FC, useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { PublishProcessRecord } from '@seedprotocol/publish'
import {
  clearCompletedPublishProcessesForSeed,
  deletePublishProcessById,
  usePublishProcessesStateForSeed,
} from '@seedprotocol/publish'
import { ChevronDown, ChevronRight, MoreVertical, Trash2 } from 'lucide-react'
import { dayjs } from '~/helpers'
import { publishStatusLabel, PublishStatusIcon } from '~/helpers/publishStatus'
import { activityDetailHref } from '~/helpers/activityProcesses'
import {
  formatPublishRecordFailure,
  publishRecordTechnicalDetail,
} from '~/helpers/formatPublishFailureMessage'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import type { PublishRun } from './usePublishRun'

type Props = {
  seedLocalId: string
  /** The current run, from the host. */
  run: Pick<PublishRun, 'publishProcess' | 'value' | 'latestRecord'>
}

function relativeStarted(record: PublishProcessRecord): string {
  return dayjs(record.startedAt).fromNow()
}

const PublishHistoryForSeed: FC<Props> = ({ seedLocalId, run }) => {
  const { records, nonActiveCount } = usePublishProcessesStateForSeed(seedLocalId)
  const { publishProcess, value, latestRecord } = run

  const [confirmClearOpen, setConfirmClearOpen] = useState(false)

  const forSeed = useMemo(() => records ?? [], [records])

  const excludeFromHistoryId = useMemo(() => {
    if (publishProcess != null) return undefined
    if (value !== 'success' && value !== 'failure') return undefined
    return latestRecord?.id
  }, [publishProcess, value, latestRecord?.id])

  const historyRows = useMemo(() => {
    return forSeed.filter((r) => {
      if (r.status === 'in_progress') return false
      if (excludeFromHistoryId != null && r.id === excludeFromHistoryId) return false
      return true
    })
  }, [forSeed, excludeFromHistoryId])

  const clearableCount = nonActiveCount ?? 0

  const handleClearAll = useCallback(async () => {
    await clearCompletedPublishProcessesForSeed(seedLocalId)
    setConfirmClearOpen(false)
  }, [seedLocalId])

  // historyRows never holds an in_progress row, so removing one never needs a stop.
  const handleRemoveOne = useCallback(async (record: PublishProcessRecord) => {
    await deletePublishProcessById(record.id)
  }, [])

  const hasInProgress = forSeed.some((r) => r.status === 'in_progress')

  return (
    <section className="mt-8 border-t border-rule pt-6" aria-label="Past runs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-ink">Past runs</h4>
        {clearableCount > 0 && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-ink-2 hover:text-ink"
              onClick={() => setConfirmClearOpen(true)}
            >
              Clear history{clearableCount > 1 ? ` (${clearableCount})` : ''}
            </Button>
            {/* Run records exist only on this device, so Clear is the one red fill (principle 10). */}
            <Dialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
              <DialogContent>
                <DialogTitle>Clear publish history?</DialogTitle>
                <DialogDescription className="mt-3 text-[13.5px] leading-snug text-ink-2">
                  Remove {clearableCount} finished record{clearableCount === 1 ? '' : 's'} for this item from this
                  device. This does not change or revoke anything on-chain.
                  {hasInProgress && (
                    <span className="mt-2 block">
                      A publish is still in progress; those rows are left until it finishes or you cancel from the
                      current publish section above.
                    </span>
                  )}
                </DialogDescription>
                <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setConfirmClearOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="button" variant="destructive" size="verb" onClick={() => void handleClearAll()}>
                    Clear
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>

      {historyRows.length === 0 ? (
        <p className="text-sm text-ink-3">
          {forSeed.some((r) => r.status === 'in_progress') || publishProcess != null
            ? 'Previous runs will appear here when finished.'
            : 'No previous publish runs for this item.'}
        </p>
      ) : (
        <ul className="space-y-2" role="list">
          {historyRows.map((record) => (
            <HistoryRow key={record.id} record={record} onRemove={handleRemoveOne} />
          ))}
        </ul>
      )}
    </section>
  )
}

type RowProps = {
  record: PublishProcessRecord
  onRemove: (record: PublishProcessRecord) => void
}

const HistoryRow: FC<RowProps> = ({ record, onRemove }) => {
  const [expanded, setExpanded] = useState(false)
  const detailsPreBody = publishRecordTechnicalDetail(record)
  const hasDetails =
    (record.errorMessage != null && record.errorMessage !== '') ||
    (record.errorDetails != null && record.errorDetails !== '')

  return (
    <li className="border border-rule bg-paper">
      <div className="flex items-start gap-2 p-3">
        <div className="shrink-0 pt-0.5">
          <PublishStatusIcon status={record.status} className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">
            {publishStatusLabel(record.status)}
          </p>
          <p className="mt-0.5 text-xs text-ink-3" title={new Date(record.startedAt).toLocaleString()}>
            {relativeStarted(record)} · {new Date(record.startedAt).toLocaleString()}
          </p>
          {record.errorMessage != null && record.errorMessage !== '' && (
            <p className="mt-1 text-xs text-ink-2">
              {formatPublishRecordFailure(record)}
            </p>
          )}
          {hasDetails && (
            <button
              type="button"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
              onClick={() => setExpanded((e) => !e)}
              aria-expanded={expanded}
            >
              {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              {expanded ? 'Hide details' : 'Details'}
            </button>
          )}
          {expanded && detailsPreBody != null && detailsPreBody !== '' && (
            <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap wrap-break-word bg-wash p-2 font-mono text-[10px] text-ink-2">
              {detailsPreBody}
            </pre>
          )}
          <Link
            to={activityDetailHref({ type: 'publish', record })}
            className="mt-2 inline-block text-xs font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
          >
            Open full details
          </Link>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="shrink-0 text-ink-3 hover:text-ink"
              aria-label="Row actions"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              className="text-danger focus:bg-danger-soft focus:text-danger"
              onSelect={(e) => {
                e.preventDefault()
                void onRemove(record)
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remove from list
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}

export default PublishHistoryForSeed
