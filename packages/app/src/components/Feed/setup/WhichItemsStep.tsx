import type { FC, ReactNode } from 'react'
import { X } from 'lucide-react'
import type { SourceNode } from '@seedprotocol/mapping'
import MapSelect, { MapSourcesContext } from '~/components/Feed/MapSelect'
import {
  WHEN_OP_LABELS,
  blankWhenCondition,
  emptyPublishWhen,
  isWhenActive,
  itemMatchesWhen,
  originWhenFields,
  whenNeedsValue,
  type PublishWhen,
  type WhenOp,
} from '~/helpers/feedMapWhen'
import { underlineActionClass } from '~/components/ui/button'

type Props = {
  when: PublishWhen
  /** The previewed item's fields: the conditions' choices, and the item the preview shows. */
  sources: SourceNode[]
  /** Every item the feed served, to count what the conditions let through. */
  feedItems: SourceNode[][]
  disabled?: boolean
  onChange: (next: PublishWhen) => void
}

/** A two-way switch: the chosen side is ink, the other is text (0298). */
function Toggle<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
  size = 'md',
}: {
  label: string
  value: T
  options: { value: T; label: ReactNode }[]
  disabled?: boolean
  onChange: (value: T) => void
  size?: 'md' | 'sm'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line bg-paper p-0.5">
      {options.map((option) => {
        const on = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`rounded-full font-semibold disabled:opacity-50 ${size === 'sm' ? 'px-2.5 py-0.5 text-[12px]' : 'px-3.5 py-1.5 text-[13px]'} ${
              on ? 'bg-ink text-white' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

const plural = (n: number) => `${n} item${n === 1 ? '' : 's'}`

/**
 * Which items, in Setup (0298): a switch between every item and only some, and under *Only some
 * items* the conditions, with how many of the feed's items they let through.
 */
const WhichItemsStep: FC<Props> = ({ when, sources, feedItems, disabled, onChange }) => {
  const fields = originWhenFields(sources)
  const some = isWhenActive(when)
  const matching = feedItems.filter((item) => itemMatchesWhen(when, item)).length
  const previewMatches = itemMatchesWhen(when, sources)

  const setCondition = (index: number, patch: Partial<PublishWhen['conditions'][number]>) =>
    onChange({ ...when, conditions: when.conditions.map((cond, i) => (i === index ? { ...cond, ...patch } : cond)) })

  return (
    <div className="max-w-[40rem]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13.5px] font-semibold text-ink">Publish</span>
        <Toggle
          label="Which items to publish"
          value={some ? 'some' : 'all'}
          disabled={disabled || fields.length === 0}
          options={[
            { value: 'all', label: 'All items' },
            { value: 'some', label: 'Only some items' },
          ]}
          onChange={(next) => {
            if (next === 'all') onChange(emptyPublishWhen())
            else if (!some) onChange({ join: 'all', conditions: [blankWhenCondition(fields[0]?.id ?? '')] })
          }}
        />
      </div>

      {some ? (
        <MapSourcesContext.Provider value={sources}>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-ink">
            <span>Publish an item when</span>
            {when.conditions.length > 1 ? (
              <>
                <Toggle
                  label="Match all or any"
                  size="sm"
                  value={when.join}
                  disabled={disabled}
                  options={[
                    { value: 'all', label: 'all' },
                    { value: 'any', label: 'any' },
                  ]}
                  onChange={(join) => onChange({ ...when, join })}
                />
                <span>of these are true:</span>
              </>
            ) : (
              <span>this is true:</span>
            )}
          </div>

          <ul className="m-0 mt-2 list-none p-0">
            {when.conditions.map((cond, index) => (
              <li
                key={index}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,9rem)_minmax(0,1fr)_1.25rem] items-center gap-x-3 border-b border-rule py-2.5"
              >
                <MapSelect
                  className="imprint-field"
                  aria-label="Field"
                  value={cond.field}
                  disabled={disabled}
                  onChange={(field) => setCondition(index, { field })}
                >
                  {fields.map((field) => (
                    <option key={field.id} value={field.id}>
                      {field.label}
                    </option>
                  ))}
                </MapSelect>
                <MapSelect
                  className="imprint-field"
                  aria-label="Comparison"
                  value={cond.op}
                  disabled={disabled}
                  onChange={(op) => setCondition(index, { op: op as WhenOp })}
                >
                  {(Object.keys(WHEN_OP_LABELS) as WhenOp[]).map((op) => (
                    <option key={op} value={op}>
                      {WHEN_OP_LABELS[op]}
                    </option>
                  ))}
                </MapSelect>
                {whenNeedsValue(cond.op) ? (
                  <input
                    className="imprint-field"
                    aria-label="Value"
                    value={cond.value ?? ''}
                    placeholder="Text to match"
                    disabled={disabled}
                    onChange={(e) => setCondition(index, { value: e.target.value })}
                  />
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  aria-label="Remove this condition"
                  disabled={disabled}
                  onClick={() => {
                    const conditions = when.conditions.filter((_, i) => i !== index)
                    onChange(conditions.length ? { ...when, conditions } : emptyPublishWhen())
                  }}
                  className="inline-flex size-5 items-center justify-center text-ink-3 hover:text-ink disabled:opacity-50"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={disabled}
            className={`mt-3 text-[12.5px] ${underlineActionClass}`}
            onClick={() =>
              onChange({ ...when, conditions: [...when.conditions, blankWhenCondition(fields[1]?.id ?? fields[0]?.id ?? '')] })
            }
          >
            Add a condition
          </button>
        </MapSourcesContext.Provider>
      ) : null}

      <p className="mt-5 text-[12.5px] text-ink-3" aria-live="polite">
        {some
          ? feedItems.length
            ? `${matching} of the ${plural(feedItems.length)} in the feed now match. The item in the preview ${
                previewMatches ? 'matches' : 'doesn’t match'
              }. Items that don’t match are skipped and never published.`
            : 'Items that don’t match are skipped and never published.'
          : feedItems.length
            ? `Every item is published. All ${plural(feedItems.length)} in the feed now match.`
            : 'Every item is published.'}
      </p>
    </div>
  )
}

export default WhichItemsStep
