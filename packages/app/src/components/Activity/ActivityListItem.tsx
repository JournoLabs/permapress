import { FC, useCallback } from 'react'
import { Link } from 'react-router'
import { PublishManager, deletePublishProcessById } from '@seedprotocol/publish'
import { CircleStop, MoreVertical, Trash2 } from 'lucide-react'
import { outcomeToast } from '~/helpers/toast'
import { canStopPublish, isRecoverableAttestationRecord } from '~/components/PublishProcess/publishRunSteps'
import {
  isAttestationOutcomeUnknownRecord,
  publishStatusLabel,
  PublishStatusIcon,
} from '~/helpers/publishStatus'
import { easSyncStatusLabel, EasSyncStatusIcon } from '~/helpers/easSyncStatus'
import { publishStateValue } from '~/helpers/persistedSnapshot'
import { activityDetailHref, type ActivityProcessRecord } from '~/helpers/activityProcesses'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { Button } from '~/components/ui/button'

export type ActivityListItemProps = {
  activity: ActivityProcessRecord
}

const ActivityListItem: FC<ActivityListItemProps> = ({ activity }) => {
  const record = activity.record
  const isPublish = activity.type === 'publish'
  const publishRecord = activity.type === 'publish' ? activity.record : null
  const easSyncRecord = activity.type === 'easSync' ? activity.record : null

  const displayAsCanceled = publishRecord?.status === 'interrupted'
  const isRecoverableAttestation = isRecoverableAttestationRecord(publishRecord)

  // Stopping one of these leaves its attempt open and blocks the next Publish (0275).
  const isLivePublish = publishRecord?.status === 'in_progress'
  const canStop =
    isLivePublish && !isRecoverableAttestation && canStopPublish(publishStateValue(publishRecord.persistedSnapshot))

  const handleCancel = useCallback(() => {
    if (!publishRecord || publishRecord.status !== 'in_progress') return
    PublishManager.stopPublish(publishRecord.seedLocalId)
    outcomeToast('Publish canceled.')
  }, [publishRecord])

  // Delete stops a live run first, so it is held where Stop is.
  const deleteHeld = !isLivePublish || canStop
    ? undefined
    : isRecoverableAttestation
      ? 'Open the run and Retry or Dismiss it first.'
      : 'Checking whether the last attestation landed. Delete is back when that finishes.'

  const handleDelete = useCallback(() => {
    if (!publishRecord || deleteHeld) return
    if (publishRecord.status === 'in_progress') {
      PublishManager.stopPublish(publishRecord.seedLocalId)
    }
    void deletePublishProcessById(publishRecord.id)
  }, [publishRecord, deleteHeld])

  const showMenu = isPublish

  const detailHref = activityDetailHref(activity)
  const title =
    activity.type === 'publish'
      ? `${activity.record.modelName || activity.record.schemaId || 'Item'} · ${activity.record.seedLocalId}`
      : `EAS sync · #${record.id ?? 'unknown'}`
  const subtitle =
    activity.type === 'publish'
      ? displayAsCanceled
        ? publishStatusLabel('interrupted')
        : publishStatusLabel(activity.record.status, {
            isRecoverableAttestation,
            isOutcomeUnknown: isAttestationOutcomeUnknownRecord(publishRecord),
          })
      : easSyncStatusLabel(easSyncRecord?.status ?? 'failed')

  return (
    <div className="flex items-center gap-4 overflow-hidden border border-rule bg-paper p-4 transition-colors hover:bg-wash">
      <Link to={detailHref} className="flex min-w-0 flex-1 items-center gap-4">
        <div className="shrink-0">
          {activity.type === 'publish' ? (
            <PublishStatusIcon
              status={displayAsCanceled ? 'interrupted' : activity.record.status}
              className="h-5 w-5"
              isRecoverableAttestation={isRecoverableAttestation}
            />
          ) : (
            <EasSyncStatusIcon status={easSyncRecord?.status ?? 'failed'} className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="imprint-chrome truncate font-medium text-ink">
            {title}
          </p>
          <p className="mt-0.5 text-sm text-ink-3">
            {subtitle}
            {record.completedAt != null && (
              <span className="ml-1">· {new Date(record.completedAt).toLocaleString()}</span>
            )}
            {record.startedAt != null &&
              record.completedAt == null &&
              !displayAsCanceled && (
              <span className="ml-1">· started {new Date(record.startedAt).toLocaleString()}</span>
            )}
          </p>
        </div>
      </Link>
      {showMenu && (
        <div className="shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-ink-3 hover:text-ink"
                aria-label="Open menu"
              >
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {canStop && (
                <DropdownMenuItem onSelect={handleCancel}>
                  <CircleStop className="mr-2 h-4 w-4" />
                  Stop
                </DropdownMenuItem>
              )}
              {canStop && <DropdownMenuSeparator />}
              <DropdownMenuItem
                className="text-danger focus:text-danger"
                onSelect={handleDelete}
                disabled={deleteHeld != null}
                title={deleteHeld}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  )
}

export default ActivityListItem
