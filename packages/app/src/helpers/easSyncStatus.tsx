import type { EasSyncProcessRecord } from '@seedprotocol/react'
import { AlertTriangle, CheckCircle2, CircleX, Download } from 'lucide-react'

type EasSyncStatus = EasSyncProcessRecord['status']

export function easSyncStatusLabel(status: EasSyncStatus): string {
  switch (status) {
    case 'in_progress':
      return 'Syncing from EAS…'
    case 'completed':
      return 'EAS sync completed'
    case 'failed':
      return 'EAS sync failed'
    default:
      return status
  }
}

export function EasSyncStatusIcon({
  status,
  className = 'h-4 w-4',
}: {
  status: EasSyncStatus
  className?: string
}) {
  switch (status) {
    case 'in_progress':
      return <Download className={`${className} animate-pulse text-ink motion-reduce:animate-none`} aria-hidden />
    case 'completed':
      return <CheckCircle2 className={`${className} text-ok`} aria-hidden />
    case 'failed':
      return <CircleX className={`${className} text-fail`} aria-hidden />
    default:
      return <AlertTriangle className={`${className} text-ink-3`} aria-hidden />
  }
}
