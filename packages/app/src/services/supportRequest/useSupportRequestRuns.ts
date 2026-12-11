import type { RunView } from '@permapress/runs'
import { useRuns } from '@permapress/runs/react'
import { runs } from '~/services/runs/appRuns'
import { SUPPORT_REQUEST_KIND } from '~/services/supportRequest/supportRequestRun'

const NONE: RunView[] = []

/** The press runs for one support request, newest first. Press names the request as the subject. */
export function useSupportRequestRuns(requestId: number | undefined): RunView[] {
  const found = useRuns(runs, { kind: SUPPORT_REQUEST_KIND, subject: String(requestId ?? '') })
  return requestId === undefined ? NONE : found
}
