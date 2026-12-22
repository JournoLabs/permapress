import type { FC } from 'react'
import type { StepKey, StepSummary } from '~/helpers/republishView'

export const STEP_NAMES: Record<StepKey, string> = {
  site: 'Site',
  found: 'Posts found',
  which: 'Which posts',
  test: 'Test',
  publish: 'Publish',
}

export const STEP_ORDER: StepKey[] = ['site', 'found', 'which', 'test', 'publish']

/** The Re-publish's steps, in Setup's step style (0298): a step not open yet is dimmed, not a button (0139). */
const RepublishSteps: FC<{
  summaries: Record<StepKey, StepSummary>
  current: StepKey
  onStep: (key: StepKey) => void
}> = ({ summaries, current, onStep }) => (
  <nav
    aria-label="Re-publish steps"
    className="w-full shrink-0 border-b border-line bg-wash px-3 py-5 lg:w-[232px] lg:border-b-0 lg:border-r"
  >
    <ol className="m-0 list-none p-0">
      {STEP_ORDER.map((key, i) => {
        const s = summaries[key]
        const on = key === current
        return s.open ? (
          <li key={key}>
            <button
              type="button"
              aria-current={on ? 'step' : undefined}
              onClick={() => onStep(key)}
              className={`relative flex w-full items-start gap-3 rounded-[10px] px-2.5 py-2.5 text-left ${
                on ? 'bg-paper shadow-[0_0_0_1px_var(--line)]' : 'hover:bg-paper/70'
              }`}
            >
              <span
                className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] bg-paper font-mono text-[11px] ${
                  on ? 'border-ink text-ink' : 'border-field text-ink-3'
                }`}
              >
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[13.5px] text-ink ${on ? 'font-bold' : 'font-semibold'}`}>{STEP_NAMES[key]}</span>
                <span className="mt-0.5 block truncate text-[12px] text-ink-3">{s.fact}</span>
              </span>
            </button>
          </li>
        ) : (
          <li key={key} className="flex items-start gap-3 px-2.5 py-2.5 opacity-55" aria-disabled="true">
            <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-field font-mono text-[11px] text-ink-3">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 pt-0.5">
              <span className="block text-[13.5px] font-semibold text-ink-3">{STEP_NAMES[key]}</span>
              <span className="mt-0.5 block truncate text-[12px] text-ink-3">{s.fact}</span>
            </span>
          </li>
        )
      })}
    </ol>
  </nav>
)

export default RepublishSteps
