import type { FC } from 'react'
import { Link } from 'react-router'
import { SUPPORT_NEEDS_PREMIUM } from '~/support/supportCopy'
import { settingsPath } from '~/pages/settingsTabs'
import { inkVerbClass } from '~/components/ui/button'

/**
 * Why a saved feed draws no write verbs: every write needs Premium (principle 15, 0222). On
 * without Premium is a payment Stripe is retrying: the feed is on, so it doesn't offer Turn on.
 */
const PremiumNeededFact: FC<{ supportActive: boolean; pipelineEnabled: boolean }> = ({
  supportActive,
  pipelineEnabled,
}) =>
  supportActive ? (
    <p className="text-[12.5px] text-ink-3">{SUPPORT_NEEDS_PREMIUM}</p>
  ) : pipelineEnabled ? (
    <p className="text-[12.5px] text-ink-3">
      Checking and changing this need Premium.{' '}
      <Link to={settingsPath('premium')} className={inkVerbClass}>
        Open Settings
      </Link>
    </p>
  ) : (
    <p className="text-[12.5px] text-ink-3">
      Turning this on needs Premium.{' '}
      <Link to={settingsPath('premium')} className={inkVerbClass}>
        Subscribe again in Settings
      </Link>
      , then Turn on.
    </p>
  )

export default PremiumNeededFact
