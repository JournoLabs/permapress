import { createRuns, type RunEvent } from '@permapress/runs'
import { dexieStore } from '@permapress/runs/dexie'
import { createAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { addWorkDeps } from '~/services/addPortfolioWork/addWorkDeps'
import { feedMapAuthorsDeps, feedMapCloseDeps } from '~/services/feedMapClose/feedMapCloseDeps'
import { createFeedMapAuthorsRun } from '~/services/feedMapClose/feedMapAuthorsRun'
import { createFeedMapCloseRun } from '~/services/feedMapClose/feedMapCloseRun'
import { supportRequestDeps } from '~/services/supportRequest/supportRequestDeps'
import { createSupportRequestRun } from '~/services/supportRequest/supportRequestRun'
import { runAccess } from '~/services/runs/runAccess'
import { RUNS_DATABASE } from '~/services/runs/runsDatabase'

function report(event: RunEvent) {
  if (event.type.startsWith('store.') || event.type === 'restore.failed' || event.type === 'locks.unavailable') {
    console.warn('[permapress:runs]', event.type, event.runId ?? '', event.error ?? '')
  }
}

export const RUN_DEFINITIONS = [
  createAddWorkRun(addWorkDeps),
  createFeedMapCloseRun(feedMapCloseDeps),
  createFeedMapAuthorsRun(feedMapAuthorsDeps),
  createSupportRequestRun(supportRequestDeps),
]

/** Above the routes, so no run depends on a page (0262). */
export const runs = createRuns({
  store: dexieStore({ name: RUNS_DATABASE }),
  definitions: RUN_DEFINITIONS,
  namespace: 'permapress',
  resources: {
    seed: () => (runAccess.seedReady ? true : null),
    session: () => runAccess.supportToken ?? runAccess.billingToken,
    wallet: () => runAccess.account,
  },
  scope: () => runAccess.scope,
  redactKeys: ['token', 'jwt', 'authorization', 'signer'],
  onEvent: report,
})
