import type { FC } from 'react'
import { Link } from 'react-router'
import RepublishMore from '~/components/Republish/RepublishMore'
import { STEP_NAMES, STEP_ORDER } from '~/components/Republish/RepublishSteps'
import { inkVerbClass } from '~/components/ui/button'
import type { Migration } from '~/helpers/republishApi'
import { isUnfinished, statusLine, type StepKey, type StepSummary } from '~/helpers/republishView'
import { settingsPath } from '~/pages/settingsTabs'

/** Why the Re-publish tab draws no write but Cancel (principle 15, 0222). */
export const RepublishNeedsPremium: FC = () => (
  <p className="m-0 text-[12.5px] text-ink-3">
    Re-publishing needs Premium.{' '}
    <Link to={settingsPath('premium')} className={inkVerbClass}>
      Open Settings
    </Link>
  </p>
)

/** Before any approval, without Premium: how far each step got, and Cancel (0333, 0341). */
const RepublishLapsed: FC<{
  m: Migration
  summaries: Record<StepKey, StepSummary>
  busy: boolean
  cancelling: boolean
  onCancel: () => void
  error: string | null
}> = ({ m, summaries, busy, cancelling, onCancel, error }) => (
  <div className="mx-auto w-full max-w-4xl px-6 py-8">
    <div className="flex flex-wrap items-baseline gap-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="m-0 text-[13.5px] font-semibold text-ink">
          {cancelling ? 'Cancelling…' : m.status === 'failed' ? statusLine(m, new Date()).line : `Re-publish from ${m.site}`}
        </p>
        <RepublishNeedsPremium />
      </div>
      {isUnfinished(m) ? <RepublishMore disabled={busy || cancelling} onCancel={onCancel} /> : null}
    </div>
    <dl className="mt-5 text-[13px]">
      {STEP_ORDER.filter((key) => summaries[key].fact).map((key) => (
        <div key={key} className="flex gap-3 border-t border-rule py-2">
          <dt className="w-32 shrink-0 text-ink-3">{STEP_NAMES[key]}</dt>
          <dd className="m-0 min-w-0 text-ink">{summaries[key].fact}</dd>
        </div>
      ))}
    </dl>
    {error ? (
      <p className="mt-4 text-[12.5px] text-ink-2" role="alert">
        {error}
      </p>
    ) : null}
  </div>
)

export default RepublishLapsed
