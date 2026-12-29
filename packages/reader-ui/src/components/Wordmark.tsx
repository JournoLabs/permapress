import type { FC } from 'react'
import { cn } from '../cn'
import { siteBrand } from '../siteBrand'

export type WordmarkProps = {
  /** Letterform height in px — 15 chrome, 13 footer (0091 / former 0053 sizes). */
  height?: 13 | 15
  className?: string
}

/**
 * Geist type wordmark — same drawing as app chrome and marketing (0106).
 * Not a PNG; the geometric-sans file was retired. A site brand prints its own name here.
 */
const Wordmark: FC<WordmarkProps> = ({ height = 15, className }) => {
  const brand = siteBrand()
  const name = brand?.name ?? 'PermaPress'
  return (
    <span
      className={cn(
        'inline-block',
        brand ? 'min-w-0 max-w-full break-words' : 'shrink-0',
        'font-bold tracking-[-0.02em] text-[color:var(--ink)]',
        height === 13 ? 'text-[13px]' : 'text-[15px]',
        // After the size: tailwind-merge lets a font size clear an earlier leading.
        // An owner's name may be long: it wraps, or truncates where the caller asks.
        brand ? 'leading-snug' : 'leading-none',
        className,
      )}
      aria-label={name}
    >
      {name}
    </span>
  )
}

export default Wordmark
