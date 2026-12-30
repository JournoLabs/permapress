import type { CSSProperties, FC, ReactNode } from 'react'
import { clipYear, portfolioClipAspect, portfolioClipTitle, type PortfolioOrder } from '@permapress/imprint'
import PortfolioCard, { isElsewhere, PortfolioMedia, type PortfolioCardClip } from './PortfolioCard'

type ViewProps = { clips: PortfolioCardClip[] }

/**
 * List, the default (0200): dense and dated, with the locked 72px slot. In date order the rows are
 * grouped by year; in the author's order a year heading would break their sequence, and with no
 * dates there is nothing to group, so there are none.
 */
export const PortfolioList: FC<ViewProps & { order: PortfolioOrder }> = ({ clips, order }) => {
  if (order !== 'date' || !clips.some((clip) => clipYear(clip))) {
    return (
      <div>
        {clips.map((clip) => (
          <PortfolioCard key={clip.id} clip={clip} layout="row" />
        ))}
      </div>
    )
  }
  const groups: { year: string; clips: PortfolioCardClip[] }[] = []
  for (const clip of clips) {
    const year = clipYear(clip) || 'Undated'
    const last = groups[groups.length - 1]
    if (last && last.year === year) last.clips.push(clip)
    else groups.push({ year, clips: [clip] })
  }
  return (
    <div>
      {groups.map((group) => (
        <section key={group.year} aria-label={group.year}>
          <p className="mt-[18px] text-[12.5px] font-semibold tabular-nums text-ink-3 first:mt-0">{group.year}</p>
          {group.clips.map((clip) => (
            <PortfolioCard key={clip.id} clip={clip} layout="row" />
          ))}
        </section>
      ))}
    </div>
  )
}

/** Grid (0200): equal 3:2 tiles, three across, then two, then one. A tile with no image keeps its slot. */
export const PortfolioGrid: FC<ViewProps> = ({ clips }) => (
  <div className="grid grid-cols-1 gap-x-5 gap-y-[26px] min-[460px]:grid-cols-2 min-[760px]:grid-cols-3">
    {clips.map((clip) => (
      <PortfolioCard key={clip.id} clip={clip} layout="tile" />
    ))}
  </div>
)

/**
 * Gallery (0200): rows of equal height at each image's own shape, so nothing is cropped
 * (principle 41). Each figure grows by its aspect ratio; a spacer keeps the last row from
 * stretching. A clip whose shape isn't stored is set at 3:2. Below 460px each takes the row, as
 * Grid's tiles do.
 */
export const PortfolioGallery: FC<ViewProps> = ({ clips }) => (
  <div className="flex flex-wrap gap-2">
    {clips.map((clip) => {
      const ar = portfolioClipAspect(clip) ?? 1.5
      const title = portfolioClipTitle(clip)
      return (
        <figure
          key={clip.id}
          className="m-0 min-w-0 grow-[var(--ar)] basis-[calc(var(--ar)*180px)] max-[459px]:basis-full"
          style={{ '--ar': ar } as CSSProperties}
        >
          <PortfolioGalleryLink clip={clip}>
            <PortfolioMedia clip={clip} className="w-full" style={{ aspectRatio: String(ar) }} />
          </PortfolioGalleryLink>
          <figcaption className="mt-[5px] truncate text-[12.5px] text-ink-3">{title}</figcaption>
        </figure>
      )
    })}
    <span aria-hidden="true" className="grow-[99]" />
  </div>
)

/**
 * A photograph opens full size; anything else in a gallery opens where its card's action would. A
 * post the site doesn't show opens on its title's own site (0361), else nothing (0357), not even at the
 * clip's own address.
 */
const PortfolioGalleryLink: FC<{ clip: PortfolioCardClip; children: ReactNode }> = ({ clip, children }) => {
  const own = clip.imageUrl ?? (clip.kind === 'image' ? clip.fileUrl : null)
  const href = clip.kind === 'image' ? own : clip.post ? clip.post.href : clip.url || null
  if (!href) return <>{children}</>
  const external = clip.kind !== 'image' && (!clip.post || isElsewhere(href))
  return (
    <a
      href={href}
      aria-label={portfolioClipTitle(clip)}
      className="block"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  )
}
