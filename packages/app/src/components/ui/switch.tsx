import { useId, type FC, type ReactNode } from 'react'
import { cn } from '~/lib/utils'

/**
 * A setting that takes effect the moment it is flipped (0220). On is ink: never seal, press or
 * green. A switch never sits in a form with a Save; a checkbox does that.
 */
export const Switch: FC<{
  checked: boolean
  onCheckedChange: (next: boolean) => void
  disabled?: boolean
  labelledBy: string
  describedBy?: string
}> = ({ checked, onCheckedChange, disabled, labelledBy, describedBy }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    disabled={disabled}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      'relative mt-0.5 h-5 w-[34px] shrink-0 cursor-pointer rounded-full border p-0',
      'transition-[background-color,border-color] duration-(--motion-exit) ease-(--motion-enter-ease) motion-reduce:transition-none',
      'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
      'after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:content-[""]',
      'after:transition-[translate,background-color] after:duration-(--motion-exit) after:ease-(--motion-enter-ease) motion-reduce:after:transition-none',
      checked
        ? 'border-ink bg-ink after:translate-x-3.5 after:bg-white'
        : 'border-line bg-paper after:bg-line',
      'disabled:cursor-not-allowed',
      checked ? 'disabled:border-field disabled:bg-field' : 'disabled:border-rule disabled:after:bg-field',
    )}
  />
)

/** Rows of settings, separated by hairlines (0220). */
export const SettingRows: FC<{ children: ReactNode; className?: string }> = ({
  children,
  className,
}) => <ul className={cn('m-0 max-w-[40rem] list-none border-t border-rule p-0', className)}>{children}</ul>

const RowText: FC<{ labelId: string; sentenceId: string; label: string; sentence: string }> = ({
  labelId,
  sentenceId,
  label,
  sentence,
}) => (
  <div className="min-w-0 flex-1">
    <b id={labelId} className="block text-sm font-bold text-ink">
      {label}
    </b>
    <span id={sentenceId} className="block text-[12.5px] text-ink-3">
      {sentence}
    </span>
  </div>
)

/**
 * A label, what *on* lets happen, and the switch. The label names the setting, never the state.
 * `sub` indents a switch that depends on the one above; while that is off it is drawn disabled
 * and keeps its own value.
 */
export const SettingRow: FC<{
  label: string
  sentence: string
  checked: boolean
  onCheckedChange: (next: boolean) => void
  disabled?: boolean
  sub?: boolean
}> = ({ label, sentence, checked, onCheckedChange, disabled, sub }) => {
  const id = useId()
  return (
    <li
      aria-disabled={disabled || undefined}
      className={cn('flex items-start gap-4 border-b border-rule py-3', sub && 'pl-[22px]')}
    >
      <div className={cn('flex min-w-0 flex-1', disabled && 'opacity-55')}>
        <RowText labelId={`${id}-l`} sentenceId={`${id}-s`} label={label} sentence={sentence} />
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        labelledBy={`${id}-l`}
        describedBy={`${id}-s`}
      />
    </li>
  )
}

/** A setting the user can't change is a fact, not a disabled switch (principle 13, 0220). */
export const SettingFact: FC<{ label: string; sentence: string; fact: string }> = ({
  label,
  sentence,
  fact,
}) => {
  const id = useId()
  return (
    <li className="flex items-start gap-4 border-b border-rule py-3">
      <RowText labelId={`${id}-l`} sentenceId={`${id}-s`} label={label} sentence={sentence} />
      <span className="mt-0.5 shrink-0 text-[12.5px] text-ink-3">{fact}</span>
    </li>
  )
}
