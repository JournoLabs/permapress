import type { FC, ReactNode } from 'react'
import { Button, underlineActionClass } from '~/components/ui/button'
import PublishRunChip from '~/components/PublishProcess/PublishRunChip'
import type { FeedMapPersistIntent } from '~/helpers/feedMapFirstPublish'
import { SUPPORT_GRANT_INACTIVE } from '~/support/supportCopy'

type Props = {
  /** Every write needs Premium, so a saved feed without it draws none (principle 15, 0222). */
  needsPremium: boolean
  premiumNeededFact: ReactNode
  /** A publication with a name and a mapped field (canShowPersistActions). */
  canPersist: boolean
  /** Support on a running feed has only authors and Pause (0224). */
  supportRunning: boolean
  /** Support may not Turn on: not drawn when withheld, a fact when the key isn't active (0219). */
  turnOnWithheld: 'hidden' | 'inactive' | null
  /** Another feed is turning on, so this one's Turn on waits (0262). */
  turnOnHold: string | null
  /** The feed's site doesn't link back yet, so Turn on waits (0345). `onOpen` goes to the link. */
  linkHold?: { site: string; onOpen: () => void } | null
  busy: boolean
  /** Nothing to save; Run test is for a saved map that isn't running (0153). */
  pageSaved: boolean
  canRunTest: boolean
  /** A feed test is running, so the saved settings must stay as they are. */
  testing?: boolean
  /** Why Run test can't use the previewed item. */
  testHold?: string | null
  hasPipeline: boolean
  pipelineEnabled: boolean
  persistWorking: FeedMapPersistIntent | null
  chipLabel: string | null
  /** Why Run test and Turn on wait for Save (0150). */
  saveFirst: string | null
  /** The 0184 sentence for names nobody assigned. */
  unassignedFact: string | null
  mapEmpty: boolean
  onSave: () => void
  onRunTest: () => void
  onPause: () => void
  onTurnOn: () => void
}

/** The map's verbs: Save, Run test, then Turn on or Pause, and the facts that gate them. */
const CommitRow: FC<Props> = ({
  needsPremium,
  premiumNeededFact,
  canPersist,
  supportRunning,
  turnOnWithheld,
  turnOnHold,
  linkHold = null,
  busy,
  pageSaved,
  canRunTest,
  testing = false,
  testHold = null,
  hasPipeline,
  pipelineEnabled,
  persistWorking,
  chipLabel,
  saveFirst,
  unassignedFact,
  mapEmpty,
  onSave,
  onRunTest,
  onPause,
  onTurnOn,
}) => {
  if (needsPremium) {
    return <div className="mt-4.5 border-t border-rule pt-3.5">{premiumNeededFact}</div>
  }
  return (
    <div className="mt-4.5 flex flex-wrap items-center gap-2.5 border-t border-rule pt-3.5">
      {canPersist && !supportRunning ? (
        <Button
          type="button"
          variant="outline"
          disabled={busy || testing || pageSaved}
          onClick={onSave}
          aria-busy={persistWorking === 'save'}
          aria-describedby={saveFirst ? 'feed-map-save-first' : undefined}
        >
          {persistWorking === 'save' ? 'Saving…' : 'Save'}
        </Button>
      ) : null}
      {supportRunning ? null : (
        <Button
          type="button"
          variant="outline"
          disabled={busy || testing || !canRunTest || Boolean(testHold)}
          onClick={onRunTest}
          aria-busy={testing}
          aria-describedby={
            testHold ? 'feed-map-test-hold' : !canRunTest && saveFirst ? 'feed-map-save-first' : undefined
          }
        >
          {testing ? 'Testing…' : 'Run test'}
        </Button>
      )}
      {canPersist ? (
        pipelineEnabled ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onPause}
          >
            Pause
          </Button>
        ) : turnOnWithheld ? (
          turnOnWithheld === 'inactive' ? (
            <p className="text-[12.5px] text-ink-3">{SUPPORT_GRANT_INACTIVE}</p>
          ) : null
        ) : turnOnHold && persistWorking !== 'turnOn' ? (
          <p className="text-[12.5px] text-ink-3">{turnOnHold}</p>
        ) : (
          <Button
            type="button"
            disabled={busy || testing || Boolean(saveFirst) || Boolean(linkHold)}
            aria-describedby={saveFirst ? 'feed-map-save-first' : linkHold ? 'feed-map-link-first' : undefined}
            onClick={onTurnOn}
            size="verb"
            aria-busy={persistWorking === 'turnOn'}
          >
            {persistWorking === 'turnOn' ? 'Turning on…' : 'Turn on'}
          </Button>
        )
      ) : null}
      {chipLabel ? <PublishRunChip label={chipLabel} live /> : null}
      {testHold && !supportRunning ? (
        <p id="feed-map-test-hold" className="text-[12.5px] text-ink-3">
          {testHold}
        </p>
      ) : null}
      {saveFirst && (canPersist || hasPipeline) ? (
        <p id="feed-map-save-first" className="text-[12.5px] text-ink-3">
          {saveFirst}
        </p>
      ) : null}
      {canPersist && linkHold && !pipelineEnabled && turnOnWithheld !== 'hidden' ? (
        <p id="feed-map-link-first" className="text-[12.5px] text-ink-3">
          <button type="button" className={underlineActionClass} onClick={linkHold.onOpen}>
            Link {linkHold.site} to your PermaPress page first
          </button>
        </p>
      ) : null}
      {canPersist && unassignedFact && !pipelineEnabled ? (
        <p className="text-[12.5px] text-ink-3">{unassignedFact}</p>
      ) : null}
      {mapEmpty ? <p className="text-[12.5px] text-ink-3">Map at least one field to save.</p> : null}
    </div>
  )
}

export default CommitRow
