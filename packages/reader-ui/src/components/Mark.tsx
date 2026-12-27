import { useState, type CSSProperties, type FC, type ReactNode } from 'react'
import { NO_SEED_ACCENT, identityAccent, initials, markLetter } from '@permapress/imprint'
import { cn } from '../cn'

type Kind = 'pub' | 'post' | 'identity' | 'media'

type Props = {
  kind?: Kind
  title?: string
  name?: string
  /**
   * The ground. For a publication, its accent; for an identity or portfolio, `seedAccent(...)`, so a
   * sealed family shows. Without it an identity draws from `seedUid`, never from `name` (0216).
   */
  accent?: string
  /** An identity's or portfolio's seed uid, when the caller has no resolved `accent`. */
  seedUid?: string | null
  /** Side in px; the app's 40px slot by default. */
  size?: number
  imageUrl?: string | null
  /** A `bg-*` or `text-*` class here replaces the ground or the white initial. */
  className?: string
  style?: CSSProperties
  children?: ReactNode
}

/**
 * Circles sign; squares contain (1:4 radius). Locked 40px slot by default. An image that can't load
 * gives way to the letter or initials (0002): through `onError` where React runs, and on a static
 * page through the page's own script, which builds the same span from the `data-mark-*` attributes
 * and the image's style (`PublicLayout` in `apps/reader`).
 */
const Mark: FC<Props> = ({
  kind = 'pub',
  title,
  name,
  accent,
  seedUid,
  size = 40,
  imageUrl,
  className,
  style: styleProp,
  children,
}) => {
  const isIdentity = kind === 'identity'
  const label = children ?? (isIdentity ? initials(name || '') : markLetter(title || name || ''))
  const radius = isIdentity ? '9999px' : kind === 'media' ? '16px' : `${Math.round(size / 4)}px`

  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const ground = isIdentity
    ? (accent ?? (seedUid ? identityAccent(seedUid) : NO_SEED_ACCENT))
    : accent || 'var(--pub-6)'
  // The ground is a class, not an inline background, so a caller's bg-* replaces it.
  const markClass = cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden bg-[var(--mark-ground)] font-bold leading-none text-white',
    className,
  )
  const style = {
    width: size,
    height: size,
    borderRadius: radius,
    fontSize: Math.round(size * 0.42),
    '--mark-ground': ground,
    ...styleProp,
  } as CSSProperties

  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        className={cn('block shrink-0 object-cover', className)}
        style={style}
        width={size}
        height={size}
        data-mark-label={typeof label === 'string' ? label : undefined}
        data-mark-class={markClass}
        onError={() => setFailedUrl(imageUrl)}
      />
    )
  }

  return (
    <span className={markClass} style={style} aria-hidden={typeof label === 'string'}>
      {label}
    </span>
  )
}

export default Mark
