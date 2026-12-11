import type { PublishProcessRecord } from '@seedprotocol/publish'
import type { EasSyncProcessRecord } from '@seedprotocol/react'

export type ActivityProcessType = 'publish' | 'easSync'

export type PublishActivityProcess = {
  type: 'publish'
  record: PublishProcessRecord
}

export type EasSyncActivityProcess = {
  type: 'easSync'
  record: EasSyncProcessRecord
}

export type ActivityProcessRecord = PublishActivityProcess | EasSyncActivityProcess

function newestFirst<T extends ActivityProcessRecord>(activities: T[]): T[] {
  return activities.sort((a, b) => (b.record.startedAt ?? 0) - (a.record.startedAt ?? 0))
}

export function publishActivities(records: PublishProcessRecord[] | undefined): PublishActivityProcess[] {
  return newestFirst((records ?? []).map((record) => ({ type: 'publish' as const, record })))
}

export function easSyncActivities(records: EasSyncProcessRecord[] | undefined): EasSyncActivityProcess[] {
  return newestFirst((records ?? []).map((record) => ({ type: 'easSync' as const, record })))
}

export function activityDetailHref(activity: ActivityProcessRecord): string {
  const id = activity.record.id
  if (id == null || !Number.isFinite(id)) {
    return '/activity'
  }
  return `/activity/${activity.type}/${id}`
}

export function activityListKey(activity: ActivityProcessRecord): string {
  const id = activity.record.id
  if (id != null && Number.isFinite(id)) {
    return `${activity.type}-${id}`
  }
  return `${activity.type}-${activity.record.startedAt ?? 'unknown'}-${activity.record.createdAt ?? 'unknown'}`
}
