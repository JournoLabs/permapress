import type { FC } from 'react'
import { cn } from '../cn'

export type WordmarkProps = {
  /** Letterform height in px — 15 chrome, 13 footer (0091 / former 0053 sizes). */
  height?: 13 | 15
  className?: string
}

/**
 * Geist type wordmark — same drawing as app chrome and marketing (0106).
 * Not a PNG; the geometric-sans file was retired.
 */
const Wordmark: FC<WordmarkProps> = ({ height = 15, className }) => (
  <span
    className={cn(
      'inline-block shrink-0 font-bold tracking-[-0.02em] text-[color:var(--ink)]',
      height === 13 ? 'text-[13px]' : 'text-[15px]',
      // After the size: tailwind-merge lets a font size clear an earlier leading.
      'leading-none',
      className,
    )}
    aria-label="PermaPress"
  >
    PermaPress
  </span>
)

export default Wordmark
