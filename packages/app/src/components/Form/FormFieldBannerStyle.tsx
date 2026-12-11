import { FC } from 'react'
import {
  BANNER_STYLE_NAMES,
  bannerStylesFor,
  resolveBannerStyle,
  type BandKind,
} from '@permapress/imprint'
import { EmptyBand } from '~/components/imprint'
import { cn } from '~/lib/utils'

export type BannerStyleBand = {
  kind: BandKind
  seedUid?: string
  /** The colour the page draws the band in: the publication accent, or the mark's colour. */
  accent: string
}

type Props = BannerStyleBand & {
  /** The stored `bannerStyle`; absent or unknown shows Tint picked. */
  value: unknown
  onPick: (style: string) => void
  /** Hovering or focusing a thumbnail draws it in the band; `null` puts the picked one back (0214). */
  onPreview?: (style: string | null) => void
}

/**
 * The style an empty banner is drawn in (0203, 0204, 0212): Tint and the kind's six styles, each
 * thumbnail drawn from this record's uid and colour, so it shows the band the page will draw.
 */
export const FormFieldBannerStyle: FC<Props> = ({ kind, seedUid, accent, value, onPick, onPreview }) => {
  const picked = resolveBannerStyle(kind, value)
  return (
    <div
      className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-x-2 gap-y-3"
      role="group"
      aria-label="Banner style"
      onMouseLeave={() => onPreview?.(null)}
    >
      {bannerStylesFor(kind).map((style) => {
        const isPicked = style === picked
        return (
          <button
            key={style}
            type="button"
            aria-pressed={isPicked}
            onClick={() => {
              if (!isPicked) onPick(style)
            }}
            onMouseEnter={() => onPreview?.(style)}
            onFocus={() => onPreview?.(style)}
            onBlur={() => onPreview?.(null)}
            className="grid gap-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span
              className={cn(
                'relative block h-11 overflow-hidden rounded-md',
                isPicked
                  ? 'shadow-[0_0_0_2px_var(--paper),0_0_0_4px_var(--ink)]'
                  : 'shadow-[inset_0_0_0_1px_var(--line)]',
              )}
            >
              <EmptyBand kind={kind} seedUid={seedUid} accent={accent} bannerStyle={style} />
            </span>
            <span className={cn('text-[12px] font-semibold', isPicked ? 'text-ink' : 'text-ink-2')}>
              {BANNER_STYLE_NAMES[style]}
              {style === 'tint' ? ' (default)' : ''}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default FormFieldBannerStyle
