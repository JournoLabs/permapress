import type { PublishProcessStatus } from '@seedprotocol/publish'
import { AlertTriangle, Ban, CheckCircle2, CircleX, Upload } from 'lucide-react'
import type { PublishRecordLike } from '~/components/PublishProcess/publishRunSteps'
import { publishStateValue } from '~/helpers/persistedSnapshot'

/** Waiting for Retry because Seed can't tell whether the attestation landed (0.8.1). */
export function isAttestationOutcomeUnknownRecord(
  record: PublishRecordLike | null | undefined,
): boolean {
  if (record == null || record.status !== 'in_progress') return false
  return (
    publishStateValue(record.persistedSnapshot) === 'attestationOutcomeUnknown' ||
    record.errorCode === 'ATTESTATION_OUTCOME_UNKNOWN'
  )
}

export function publishStatusLabel(
  status: PublishProcessStatus,
  options?: {
    isRecoverableAttestation?: boolean
    isOutcomeUnknown?: boolean
    /** No tab has the run, so there is no Retry to click. */
    noRetry?: boolean
  },
): string {
  if (status === 'in_progress' && options?.isOutcomeUnknown) {
    return options.noRetry ? 'Not confirmed yet' : 'Not confirmed yet — click Retry'
  }
  if (status === 'in_progress' && options?.isRecoverableAttestation) {
    return options.noRetry ? 'Attestation failed' : 'Attestation failed — click Retry'
  }
  switch (status) {
    case 'in_progress':
      return 'Publishing…'
    case 'completed':
      return 'Published'
    case 'failed':
      return 'Failed'
    case 'interrupted':
      return 'Canceled'
    default:
      return status
  }
}

export function PublishStatusIcon({
  status,
  className = 'h-4 w-4',
  isRecoverableAttestation = false,
}: {
  status: PublishProcessStatus
  className?: string
  isRecoverableAttestation?: boolean
}) {
  if (status === 'in_progress' && isRecoverableAttestation) {
    return <AlertTriangle className={`${className} text-ink`} aria-hidden />
  }

  switch (status) {
    case 'in_progress':
      return <Upload className={`${className} animate-pulse text-ink motion-reduce:animate-none`} aria-hidden />
    case 'completed':
      return <CheckCircle2 className={`${className} text-ok`} aria-hidden />
    case 'failed':
      return <CircleX className={`${className} text-fail`} aria-hidden />
    case 'interrupted':
      return <Ban className={`${className} text-ink-2`} aria-hidden />
    default:
      return <AlertTriangle className={`${className} text-ink-3`} aria-hidden />
  }
}
