import type { FC } from 'react'
import { Link } from 'react-router'
import { useRuns } from 'durable-runs/react'
import { cn } from '~/lib/utils'
import { claimCardRun, STAND_IN_CLAIM_KIND } from '~/claim/claimRun'
import { addWorkCardRun } from '~/services/addPortfolioWork/addPortfolioWorkRun'
import { authorsCardRun } from '~/services/feedMapClose/feedMapAuthorsRun'
import { feedMapCardRun } from '~/services/feedMapClose/feedMapCloseRun'
import { supportRequestCardRun } from '~/services/supportRequest/supportRequestRun'
import { runs } from '~/services/runs/appRuns'
import type { CardRun } from '~/helpers/runningCard'

/**
 * Runs that aren't Seed publishes, for *All runs* on the Running card (0262). They're kept a day,
 * or a week once one fails, so this is recent work, not a history.
 */
const AppRunsSection: FC = () => {
  const all = useRuns(runs)
  const rows: CardRun[] = []
  for (const run of all) {
    if (run.kind === 'feed-map-close') {
      const row = feedMapCardRun({ ...run, dismissedAt: null }, 0)
      if (row) rows.push(row)
    }
    if (run.kind === 'feed-map-authors') {
      const row = authorsCardRun({ ...run, dismissedAt: null }, 0)
      if (row) rows.push(row)
    }
    if (run.kind === 'support-request') {
      const row = supportRequestCardRun({ ...run, dismissedAt: null }, 0)
      if (row) rows.push(row)
    }
    if (run.kind === STAND_IN_CLAIM_KIND) {
      const row = claimCardRun({ ...run, dismissedAt: null }, 0)
      if (row) rows.push(row)
    }
  }
  const addWork = addWorkCardRun(
    all.filter((run) => run.kind === 'add-work').map((run) => ({ ...run, dismissedAt: null })),
    0,
  )
  if (addWork) rows.push(addWork)
  if (rows.length === 0) return null

  return (
    <section aria-label="Other runs" className="space-y-3 border-t border-rule pt-8">
      <h2 className="text-sm font-semibold text-ink-2">Feed maps, Add work, support requests and claims</h2>
      {rows.map((row) => (
        <Link
          key={row.key}
          to={row.href}
          className="flex items-center gap-4 border border-rule bg-paper p-4 transition-colors hover:bg-wash"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-ink">{row.name}</span>
            <span className={cn('flex items-center gap-1.5 text-sm text-ink-3', row.phase === 'failed' && 'text-ink')}>
              {row.phase === 'failed' ? <span aria-hidden className="size-[7px] rounded-full bg-fail" /> : null}
              {row.line ?? row.step}
            </span>
          </span>
        </Link>
      ))}
    </section>
  )
}

export default AppRunsSection
