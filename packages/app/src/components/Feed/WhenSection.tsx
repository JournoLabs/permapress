import type { FC } from 'react'
import type { SourceNode } from '@seedprotocol/mapping'
import {
  WHEN_OP_LABELS,
  blankWhenCondition,
  emptyPublishWhen,
  isWhenActive,
  originWhenFields,
  whenFieldChoices,
  whenNeedsValue,
  whenSampleFact,
  whenSentence,
  type PublishWhen,
  type WhenOp,
} from '~/helpers/feedMapWhen'
import { buttonVariants, inkVerbClass } from '~/components/ui/button'
import SectionLabel from '~/components/imprint/SectionLabel'
import { cn } from '~/lib/utils'

type WhenSectionProps = {
  when: PublishWhen
  sources: SourceNode[]
  disabled?: boolean
  onChange: (next: PublishWhen) => void
}

const WhenSection: FC<WhenSectionProps> = ({
  when,
  sources,
  disabled,
  onChange,
}) => {
  const fields = originWhenFields(sources)
  const active = isWhenActive(when)
  const joinWord = when.join === 'all' ? 'and' : 'or'
  const defaultField = fields[0]?.id ?? ''

  const setCondition = (index: number, patch: Partial<PublishWhen['conditions'][number]>) => {
    const conditions = when.conditions.map((cond, i) =>
      i === index ? { ...cond, ...patch } : cond,
    )
    onChange({ ...when, conditions })
  }

  if (!active) {
    return (
      <section>
        <SectionLabel>When</SectionLabel>
        <div className="flex max-w-xl flex-wrap items-baseline justify-between gap-3">
          <p className="m-0 text-[12.5px] text-ink-3">
            All items. Every sample would publish.
          </p>
          <button
            type="button"
            disabled={disabled || fields.length === 0}
            onClick={() =>
              onChange({
                join: 'all',
                conditions: [blankWhenCondition(defaultField)],
              })
            }
            className={cn('border-0 bg-transparent p-0 text-[12.5px]', inkVerbClass, 'disabled:cursor-not-allowed disabled:opacity-50')}
          >
            Only some items
          </button>
        </div>
      </section>
    )
  }

  return (
    <section>
      <SectionLabel>When</SectionLabel>
      <div className="flex max-w-[44rem] flex-wrap items-baseline gap-2 text-[13.5px] tracking-tight">
        <span>Publish when</span>
        <select
          className="imprint-field min-w-[5.75rem] py-1"
          aria-label="Match all or any conditions"
          value={when.join}
          disabled={disabled}
          onChange={(e) =>
            onChange({
              ...when,
              join: e.target.value === 'any' ? 'any' : 'all',
            })
          }
        >
          <option value="all">all</option>
          <option value="any">any</option>
        </select>
        <span>of these are true.</span>
      </div>
      {when.conditions.map((cond, index) => (
        <div key={`${cond.field}-${index}`}>
          {index > 0 ? (
            <p className="mb-0 mt-2 pl-7 text-[12.5px] text-ink-2">{joinWord}</p>
          ) : null}
          <div className="mt-2 grid max-w-[44rem] grid-cols-[28px_minmax(8rem,11rem)_minmax(8rem,11rem)_minmax(7rem,1fr)_auto] items-center gap-x-2.5 gap-y-2 border-b border-rule py-2.5 last:border-b-0">
            <span className="text-[13.5px] font-bold tracking-tight">If</span>
            <select
              className="imprint-field font-mono text-[12.5px] tracking-tight"
              aria-label="Source field"
              value={cond.field}
              disabled={disabled}
              onChange={(e) => setCondition(index, { field: e.target.value })}
            >
              {whenFieldChoices(cond.field, sources).map((field) => (
                <option key={field.id} value={field.id}>
                  {field.label}
                </option>
              ))}
            </select>
            <select
              className="imprint-field"
              aria-label="Comparison"
              value={cond.op}
              disabled={disabled}
              onChange={(e) =>
                setCondition(index, { op: e.target.value as WhenOp })
              }
            >
              {(Object.keys(WHEN_OP_LABELS) as WhenOp[]).map((op) => (
                <option key={op} value={op}>
                  {WHEN_OP_LABELS[op]}
                </option>
              ))}
            </select>
            {whenNeedsValue(cond.op) ? (
              <input
                className="imprint-field"
                aria-label="Value"
                value={cond.value ?? ''}
                placeholder="value"
                disabled={disabled}
                onChange={(e) => setCondition(index, { value: e.target.value })}
              />
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={disabled || when.conditions.length < 2}
              onClick={() =>
                onChange({
                  ...when,
                  conditions: when.conditions.filter((_, i) => i !== index),
                })
              }
              className={cn('border-0 bg-transparent p-0 text-[12.5px]', inkVerbClass, 'disabled:cursor-not-allowed disabled:text-ink-3 disabled:no-underline')}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <p className="mt-3.5 max-w-[44rem] text-[13.5px] tracking-tight">
        then <span className="font-bold">publish</span>. Otherwise do not.
      </p>
      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onChange({
              ...when,
              conditions: [
                ...when.conditions,
                blankWhenCondition(fields[1]?.id || defaultField),
              ],
            })
          }
          className={buttonVariants({ variant: 'outline', size: 'verb' })}
        >
          Add a condition
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(emptyPublishWhen())}
          className={cn('border-0 bg-transparent p-0 text-[12.5px]', inkVerbClass, 'disabled:cursor-not-allowed disabled:opacity-50')}
        >
          All items
        </button>
      </div>
      <p className="mt-2 text-[12.5px] text-ink-3">
        {whenSampleFact(when, sources)}
      </p>
      <p className="sr-only">{whenSentence(when, sources)}</p>
    </section>
  )
}

export default WhenSection
