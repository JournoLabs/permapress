import { createRuns, type RunEvent } from 'durable-runs'
import { dexieStore } from 'durable-runs/dexie'
import { createStandInClaimRun } from '~/claim/claimRun'
import { claimRunDeps } from '~/claim/claimRunDeps'
import { createAddWorkRun } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { addWorkDeps } from '~/services/addPortfolioWork/addWorkDeps'
import { feedMapAuthorsDeps, feedMapCloseDeps } from '~/services/feedMapClose/feedMapCloseDeps'
import { createFeedMapAuthorsRun } from '~/services/feedMapClose/feedMapAuthorsRun'
import { createFeedMapCloseRun } from '~/services/feedMapClose/feedMapCloseRun'
import { supportRequestDeps } from '~/services/supportRequest/supportRequestDeps'
import { createSupportRequestRun } from '~/services/supportRequest/supportRequestRun'
import { clipSettled } from '~/helpers/portfolioGallery'
import { runAccess } from '~/services/runs/runAccess'
import { RUNS_DATABASE } from '~/services/runs/runsDatabase'

/** An Add work run ended, here or resumed after a reload: its clip's image is known now (0340). */
async function checkClipSection(runId: string) {
  const found = await runs.get(runId)
  if (found?.run.kind !== 'add-work') return
  for (const clipId of found.run.subjects) await clipSettled(clipId)
}

function report(event: RunEvent) {
  if (event.type === 'run.finished' && event.runId) {
    void checkClipSection(event.runId).catch((err) => console.warn('Checking the clip’s section failed', err))
  }
  if (event.type.startsWith('store.') || event.type === 'restore.failed' || event.type === 'locks.unavailable') {
    console.warn('[permapress:runs]', event.type, event.runId ?? '', event.error ?? '')
  }
}

export const RUN_DEFINITIONS = [
  createAddWorkRun(addWorkDeps),
  createFeedMapCloseRun(feedMapCloseDeps),
  createFeedMapAuthorsRun(feedMapAuthorsDeps),
  createSupportRequestRun(supportRequestDeps),
  createStandInClaimRun(claimRunDeps),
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
