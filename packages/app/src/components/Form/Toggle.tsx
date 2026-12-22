import type { ReactNode } from 'react'

/** A two-way switch: the chosen side is ink, the other is text (0298). */
export default function Toggle<T extends string>({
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
