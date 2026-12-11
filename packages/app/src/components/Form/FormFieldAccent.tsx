import { FC } from 'react'
import {
  ACCENT_UID,
  accentOptions,
  draftAccentFamily,
  isAccentFamily,
  type AccentKind,
} from '@permapress/imprint'
import { cn } from '~/lib/utils'

type Props = {
  kind: AccentKind
  seedUid?: string
  seedLocalId?: string
  /** The stored `accent`: a family, `uid`, or absent. */
  value: unknown
  onPick: (value: string) => void
  /** Hovering or focusing a swatch draws it on the band and the mark; `null` puts the picked one back. */
  onPreview?: (value: string | null) => void
}

const OWN: Record<AccentKind, string> = {
  publication: 'title',
  identity: 'identity',
  portfolio: 'portfolio',
}

/**
 * The Colour row (0215, 0216, 0217): the record's own colour, then its shade of each family. Each
 * swatch is this record's colour, never a sample. A draft shows the family its first Publish will
 * seal as picked, and its own colour can't be shown until the uid exists.
 */
export const FormFieldAccent: FC<Props> = ({ kind, seedUid, seedLocalId, value, onPick, onPreview }) => {
  const draft = !seedUid
  const picked = isAccentFamily(value)
    ? value
    : value === ACCENT_UID || !draft
      ? ACCENT_UID
      : draftAccentFamily(seedLocalId || '')
  const options = accentOptions(kind, { seedUid, seedLocalId })

  return (
    <div className="grid gap-2">
      <div
        className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        role="group"
        aria-label="Colour"
        onMouseLeave={() => onPreview?.(null)}
      >
        {options.map((option) => {
          const isPicked = option.value === picked
          const own = option.value === ACCENT_UID
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isPicked}
              title={
                own && !option.colour
                  ? 'Set by the uid when you first publish, so it can’t be shown yet'
                  : (option.colour ?? undefined)
              }
              onClick={() => {
                if (!isPicked) onPick(option.value)
              }}
              onMouseEnter={() => onPreview?.(option.value)}
              onFocus={() => onPreview?.(option.value)}
              onBlur={() => onPreview?.(null)}
              className={cn(
                'flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-left text-[11.5px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                isPicked
                  ? 'text-ink shadow-[0_0_0_2px_var(--ink)]'
                  : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--rule)]',
              )}
            >
              <span
                className={cn(
                  'size-4 shrink-0 rounded-full',
                  !option.colour && 'border border-dashed border-line',
                )}
                style={option.colour ? { background: option.colour } : undefined}
                aria-hidden
              />
              <span className="truncate">{own ? `This ${OWN[kind]}’s` : option.name}</span>
            </button>
          )
        })}
      </div>
      <p className="m-0 text-[12px] text-ink-3">
        {draft
          ? 'The shade is set when you first publish.'
          : `The exact shade comes from this ${OWN[kind]}’s uid.`}
      </p>
    </div>
  )
}

export default FormFieldAccent
