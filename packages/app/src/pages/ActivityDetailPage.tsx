import type { FC, ReactNode } from 'react'
import { useParams, Navigate, Link } from 'react-router'
import { usePublishProcessById, type PublishProcessRecord } from '@seedprotocol/publish'
import { useEasSyncProcessById } from '@seedprotocol/react'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import { PublishRunWayOnActions, PublishRunWayOnNote } from '~/components/PublishProcess/PublishRunWayOn'
import { usePublishRun, type PublishRun } from '~/components/PublishProcess/usePublishRun'
import { errorStepToLabel, isRecoverableAttestationRecord } from '~/components/PublishProcess/publishRunSteps'
import {
  isAttestationOutcomeUnknownRecord,
  publishStatusLabel,
  PublishStatusIcon,
} from '~/helpers/publishStatus'
import { easSyncStatusLabel, EasSyncStatusIcon } from '~/helpers/easSyncStatus'
import {
  formatPublishRecordFailure,
  publishRecordTechnicalDetail,
  withoutRetrySentences,
} from '~/helpers/formatPublishFailureMessage'
import { publishRecordItemHref } from '~/helpers/publishRecordRoutes'
import type { ActivityProcessType } from '~/helpers/activityProcesses'
import { cn } from '~/lib/utils'
import { ArrowLeft } from 'lucide-react'

function parseActivityProcessType(value: string | undefined): ActivityProcessType | null {
  if (value === 'publish' || value === 'easSync') return value
  return null
}

function prettyJsonText(raw: string | null | undefined): string | null {
  if (raw == null || raw.trim() === '') return null
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

const ActivityDetailPage: FC = () => {
  const { processType, recordId } = useParams<{ processType?: string; recordId?: string }>()
  const resolvedType = parseActivityProcessType(processType)
  const id = recordId != null ? Number(recordId) : NaN
  const isValidId = Number.isFinite(id)
  const isPublish = resolvedType === 'publish'

  const publishResult = usePublishProcessById(
    isValidId && resolvedType === 'publish' ? id : undefined,
  )
  const easSyncResult = useEasSyncProcessById(
    isValidId && resolvedType === 'easSync' ? id : undefined,
  )

  // Keyed by seed, so it is this run's only when this is the seed's newest.
  const seedRun = usePublishRun(publishResult.record?.seedLocalId ?? '')

  // /activity/:recordId is the old short form of a publish run's page; old links still use it.
  if (processType == null && recordId) {
    return <Navigate to={`/activity/publish/${recordId}`} replace />
  }

  if (!recordId || !isValidId || resolvedType == null) {
    return <Navigate to="/activity" replace />
  }

  const isLoading = isPublish ? publishResult.isLoading : easSyncResult.isLoading

  if (isLoading) {
    return (
      <PageContainer>
        <PageHeader title={isPublish ? 'Run' : 'EAS sync'} description="Loading…" />
        <p className="mt-10 text-sm text-ink-3">Loading…</p>
      </PageContainer>
    )
  }

  const publishRecord = isPublish ? publishResult.record : null
  const easSyncRecord = !isPublish ? easSyncResult.record : null
  const record = publishRecord ?? easSyncRecord

  if (record == null) {
    return <Navigate to="/activity" replace />
  }

  const itemHref = publishRecord ? publishRecordItemHref(publishRecord) : null
  const isRecoverableAttestation = isRecoverableAttestationRecord(publishRecord)
  const waitingRun =
    isRecoverableAttestation && seedRun.latestRecord?.id === publishRecord?.id && seedRun.isRecoverable
      ? seedRun
      : null
  /** No Retry here or in another tab, so nothing on the page names it. */
  const noRetry = isRecoverableAttestation && (waitingRun?.noRetry ?? true)
  const publishError = publishRecord ? formatPublishRecordFailure(publishRecord) : ''
  const easStatus = easSyncRecord?.status ?? 'failed'
  const failedAt =
    publishRecord && (publishRecord.status === 'failed' || isRecoverableAttestation)
      ? errorStepToLabel(publishRecord.errorStep)
      : ''

  return (
    <PageContainer>
      <PageHeader
        title={isPublish ? 'Run' : 'EAS sync'}
        description={
          publishRecord
            ? `Run for ${publishRecord.modelName} · ${publishRecord.seedLocalId}`
            : `Sync #${record.id ?? id}`
        }
      />
      <div className="mt-10 space-y-6">
        <div>
          <Link
            to="/activity"
            className="inline-flex items-center gap-2 text-sm font-medium text-ink-2 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Activity
          </Link>
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Process type">{isPublish ? 'Publish' : 'EAS sync'}</Field>
          <Field label="Process ID" className="font-mono">{record.id}</Field>
          {publishRecord && (
            <>
              <Field label="Model">{publishRecord.modelName}</Field>
              <Field label="Item ID" className="font-mono">{publishRecord.seedLocalId}</Field>
              {publishRecord.schemaId != null && <Field label="Schema">{publishRecord.schemaId}</Field>}
            </>
          )}
          <Field label="Status" className="flex items-center gap-2">
            {publishRecord ? (
              <>
                <PublishStatusIcon
                  status={publishRecord.status}
                  className="h-4 w-4"
                  isRecoverableAttestation={isRecoverableAttestation}
                />
                {publishStatusLabel(publishRecord.status, {
                  isRecoverableAttestation,
                  isOutcomeUnknown: isAttestationOutcomeUnknownRecord(publishRecord),
                  noRetry,
                })}
              </>
            ) : (
              <>
                <EasSyncStatusIcon status={easStatus} className="h-4 w-4" />
                {easSyncStatusLabel(easStatus)}
              </>
            )}
          </Field>
          <Field label="Started">{new Date(record.startedAt).toLocaleString()}</Field>
          {record.completedAt != null && (
            <Field label="Completed">{new Date(record.completedAt).toLocaleString()}</Field>
          )}
          {record.errorMessage != null && record.errorMessage !== '' && (
            <Field label="Error" wide className="text-ink-2">
              {publishRecord ? (noRetry ? withoutRetrySentences(publishError) : publishError) : record.errorMessage}
            </Field>
          )}
          {failedAt !== '' && (
            <Field label={isRecoverableAttestation && !noRetry ? 'Retry available at' : 'Failed at'} wide>
              {failedAt}
            </Field>
          )}
        </dl>

        {publishRecord && waitingRun && <WaitingRun record={publishRecord} run={waitingRun} />}

        {easSyncRecord && (
          <>
            <Pre title="Request payload">{prettyJsonText(easSyncRecord.requestPayload)}</Pre>
            <Pre title="Persisted snapshot">{prettyJsonText(easSyncRecord.persistedSnapshot)}</Pre>
          </>
        )}
        <Pre title="Technical details" short>
          {publishRecord ? publishRecordTechnicalDetail(publishRecord) : easSyncRecord?.errorDetails}
        </Pre>

        {itemHref && (
          <div>
            <Link
              to={itemHref}
              className="text-sm font-medium text-ink underline-offset-4 hover:underline"
            >
              View item →
            </Link>
          </div>
        )}
      </div>
    </PageContainer>
  )
}

/** What the author can do with a run that waits for them (0275), or why they can't here. */
function WaitingRun({ record, run }: { record: PublishProcessRecord; run: PublishRun }) {
  if (run.waitsInOtherTab) return <PublishRunWayOnNote run={run} className="text-sm" />
  return (
    <div className="space-y-3">
      {/* The fields above have the row's own error. */}
      {!record.errorMessage && <p className="text-sm text-ink-2">{run.failureMessage}</p>}
      <PublishRunWayOnNote run={run} className="text-sm" />
      {run.publishProcess != null && (
        <div className="flex flex-wrap items-center gap-2">
          <PublishRunWayOnActions run={run} />
        </div>
      )}
    </div>
  )
}

function Field({
  label,
  wide = false,
  className,
  children,
}: {
  label: string
  wide?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-sm font-medium text-ink-3">{label}</dt>
      <dd className={cn('mt-1 text-sm text-ink', className)}>{children}</dd>
    </div>
  )
}

/** A scrolling block of raw text; absent when there is none. */
function Pre({
  title,
  short = false,
  children,
}: {
  title: string
  short?: boolean
  children: string | null | undefined
}) {
  if (children == null || children.trim() === '') return null
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-ink-3">{title}</h3>
      <pre
        className={cn(
          'overflow-auto whitespace-pre-wrap wrap-break-word bg-wash p-3 font-mono text-xs text-ink-2',
          short ? 'max-h-48' : 'max-h-72',
        )}
      >
        {children}
      </pre>
    </div>
  )
}

export default ActivityDetailPage
