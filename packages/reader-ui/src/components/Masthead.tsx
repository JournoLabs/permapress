import type { FC, ReactNode } from 'react'
import { siteBrand } from '../siteBrand'
import Mark from './Mark'
import Wordmark from './Wordmark'

export type MastheadProps = {
  variant: 'host' | 'publication'
  /** Host left-side destination (e.g. `/network`). Ignored for publication variant. */
  wordmarkHref?: string
  /** Host left-side mark. Defaults to the type wordmark (0106). */
  wordmark?: ReactNode
  /** Omit on a specimen — Open PermaPress is a public-page destination (0095). */
  openAppHref?: string
  openAppLabel?: string
  publicationName?: string
  publicationAccent?: string
  publicationLogoUrl?: string | null
  publicationHref?: string
  /** The app's local logo, a bare `<img>`, drawn in the mark's place on a specimen (0179). */
  publicationLogo?: ReactNode
}

const Masthead: FC<MastheadProps> = ({
  variant,
  wordmarkHref = '/network',
  wordmark,
  openAppHref,
  openAppLabel = 'Open PermaPress',
  publicationName = '',
  publicationAccent,
  publicationLogoUrl,
  publicationHref,
  publicationLogo,
}) => {
  // A site under its own name has no app to open, and its own home.
  const brand = siteBrand()
  const mark = publicationLogo ? (
    <span className="block size-7 shrink-0 overflow-hidden rounded-[7px] *:h-full *:w-full *:object-cover">
      {publicationLogo}
    </span>
  ) : (
    <Mark kind="pub" title={publicationName} accent={publicationAccent} imageUrl={publicationLogoUrl} size={28} />
  )
  return (
    <header className="h-14 border-b border-[color:var(--rule)] bg-[color:var(--paper)]">
      <div className="flex h-full items-center justify-between px-5 sm:px-8">
        {variant === 'host' ? (
          <a
            href={brand?.homeHref ?? wordmarkHref}
            className={brand ? 'flex min-w-0 items-center' : 'flex items-center'}
            aria-label={`${brand?.name ?? 'PermaPress'} home`}
          >
            {wordmark ??
              (brand?.logoUrl ? (
                <img src={brand.logoUrl} alt={brand.name} className="h-7 w-auto max-w-full object-contain" />
              ) : (
                <Wordmark height={15} className={brand ? 'truncate' : undefined} />
              ))}
          </a>
        ) : publicationHref ? (
          <a
            href={publicationHref}
            className="flex min-w-0 items-center gap-2.5 text-[color:var(--ink)] no-underline"
          >
            {mark}
            <span className="truncate text-[15px] font-bold tracking-[-0.01em]">
              {publicationName}
            </span>
          </a>
        ) : (
          <span className="flex min-w-0 items-center gap-2.5 text-[color:var(--ink)]">
            {mark}
            <span className="truncate text-[15px] font-bold tracking-[-0.01em]">
              {publicationName}
            </span>
          </span>
        )}
        {openAppHref && !brand ? (
          <a
            href={openAppHref}
            className="shrink-0 text-[13.5px] font-semibold text-[color:var(--ink-2)] no-underline hover:text-[color:var(--ink)]"
          >
            {openAppLabel}
          </a>
        ) : null}
      </div>
    </header>
  )
}

export default Masthead
