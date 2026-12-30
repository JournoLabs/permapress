import type { CSSProperties, FC, ReactNode } from 'react'
import {
  formatClipDate,
  initials,
  portfolioClipFacts,
  portfolioClipIsIcon,
  portfolioClipSource,
  portfolioClipTitle,
  portfolioKindLabel,
  type PortfolioClip,
} from '@permapress/imprint'
import { cn } from '../cn'

/**
 * A clip as the reader components take it. The authoring app's Preview also passes `media` (the
 * clip's local image) and `player` (`SeedMediaAudio` on its local file), because nothing is public
 * until Publish; the site passes neither and the card reads the URLs.
 */
export type PortfolioCardClip = PortfolioClip & {
  media?: ReactNode
  player?: ReactNode
}

/** Row: List's 72px slot beside the text. Tile: Grid's 3:2 slot above it. Featured: larger, side by side. */
export type PortfolioCardLayout = 'row' | 'tile' | 'featured'

const ACTION = 'font-semibold text-ink-2 no-underline hover:text-ink hover:underline'

/**
 * The image we hold for the slot: Preview's local one, else the stored image, else a photo's file.
 * An icon is contained; everything else covers the slot.
 */
function slotImage(
  clip: PortfolioCardClip,
  className: string,
  style?: CSSProperties,
  fit: 'cover' | 'contain' = 'cover',
): ReactNode {
  if (clip.media) {
    return (
      <span
        className={cn('block *:h-full *:w-full', fit === 'contain' ? '*:object-contain' : '*:object-cover', className)}
        style={style}
      >
        {clip.media}
      </span>
    )
  }
  const src = clip.imageUrl ?? (clip.kind === 'image' ? clip.fileUrl : null)
  if (!src) return null
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn('block', fit === 'contain' ? 'object-contain' : 'object-cover', className)}
      style={style}
    />
  )
}

const Badge: FC<{ children: ReactNode }> = ({ children }) => (
  <span className="absolute bottom-2.5 right-2.5 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[11px] leading-[1.4] text-paper">
    {children}
  </span>
)

/** A play glyph on a poster. It opens the platform with the card's action; nothing plays here (0198). */
const PlayGlyph: FC = () => (
  <span
    aria-hidden="true"
    className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink/80"
  >
    <svg width="14" height="16" viewBox="0 0 14 16" className="ml-0.5 fill-paper">
      <path d="M0 0l14 8-14 8z" />
    </svg>
  </span>
)

/**
 * The media slot (0198): what fills it depends on the kind, and it is never invented (principle 02,
 * 0002). A site with no `og:image` shows its own icon (0210). With nothing we hold, the outlet's
 * initials on wash. A PermaPress post is its own words.
 * Media squares sit at 16px radius (principle 03).
 */
export const PortfolioMedia: FC<{
  clip: PortfolioCardClip
  className?: string
  style?: CSSProperties
  /** List's 72px slot: no badge or glyph, which don't fit. */
  small?: boolean
}> = ({ clip, className, style, small = false }) => {
  const frame = cn('relative block overflow-hidden rounded-2xl', className)

  // An icon, contained in a square at the slot's centre (0210, 0318, principle 03).
  if (portfolioClipIsIcon(clip)) {
    const icon = slotImage(clip, 'aspect-square h-full max-w-full overflow-hidden rounded-2xl', undefined, 'contain')
    if (icon) {
      return (
        <span className={cn(frame, 'grid place-items-center bg-wash shadow-[inset_0_0_0_1px_var(--rule)]')} style={style}>
          {icon}
        </span>
      )
    }
  }

  const image = slotImage(clip, 'absolute inset-0 h-full w-full')
  if (image) {
    return (
      <span className={cn(frame, 'bg-wash')} style={style}>
        {image}
        {!small && clip.kind === 'video' ? <PlayGlyph /> : null}
        {!small && (clip.kind === 'video' || clip.kind === 'audio') && clip.duration ? (
          <Badge>{clip.duration}</Badge>
        ) : null}
      </span>
    )
  }

  if (clip.kind === 'post' && clip.post?.summary && !small) {
    return (
      <span
        className={cn(frame, 'flex bg-paper p-[18px] shadow-[inset_0_0_0_1px_var(--rule)]')}
        style={style}
      >
        <span className="line-clamp-5 text-[14px] leading-[1.45] text-ink">{clip.post.summary}</span>
      </span>
    )
  }

  // The outlet's initials; a file the author dropped has no outlet, so its title's. A PermaPress
  // post's network is PermaPress, as its facts say.
  const source = clip.kind === 'post' && clip.post ? 'PermaPress' : portfolioClipSource(clip)
  const letters = initials((source || clip.title).replace(/[.&-]+/g, ' ')) || '?'
  return (
    <span
      aria-hidden="true"
      className={cn(frame, 'grid place-items-center bg-wash font-bold text-ink-2 shadow-[inset_0_0_0_1px_var(--rule)]')}
      style={style}
    >
      <span className={small ? 'text-[18px]' : 'text-[22px]'}>{letters}</span>
      {!small && (clip.kind === 'video' || clip.kind === 'audio') && clip.duration ? (
        <Badge>{clip.duration}</Badge>
      ) : null}
    </span>
  )
}

/** The kind as a word in ink-2 (principle 58), then the kind's facts (0198). */
export const PortfolioFacts: FC<{ clip: PortfolioClip; className?: string }> = ({ clip, className }) => (
  <p className={cn('text-[12.5px] leading-[1.45] text-ink-3', className)}>
    <b className="font-semibold text-ink-2">{portfolioKindLabel(clip.kind)}</b>
    {portfolioClipFacts(clip).map((fact, i) => (
      <span key={i}>
        <span aria-hidden="true"> · </span>
        {fact}
      </span>
    ))}
  </p>
)

function external(href: string, label: string): ReactNode {
  return (
    <a href={href} className={ACTION} target="_blank" rel="noopener noreferrer">
      {label} ↗
    </a>
  )
}

/** Whether a pinned post's page is on its title's own site rather than here (0361). */
export const isElsewhere = (href: string) => href.startsWith('https://')

function own(href: string | null, label: string): ReactNode {
  return href ? (
    <a href={href} className={ACTION}>
      {label}
    </a>
  ) : (
    <span className="font-semibold text-ink-2">{label}</span>
  )
}

/**
 * The one action for the kind (0198), and *Copy saved {date}* as a fact that opens nothing:
 * readers see that a copy exists and when; only the author opens it (0199, question 34). An
 * episode plays only from a file we hold; nothing from another company loads here (principle 28).
 */
export const PortfolioActions: FC<{ clip: PortfolioCardClip; className?: string }> = ({
  clip,
  className,
}) => {
  const source = portfolioClipSource(clip)
  const actions: ReactNode[] = []
  let player: ReactNode = null
  switch (clip.kind) {
    case 'image':
      actions.push(own(clip.imageUrl ?? clip.fileUrl, 'Open full size'))
      break
    case 'video':
      if (clip.url) actions.push(external(clip.url, `Watch on ${source}`))
      break
    case 'audio':
      if (clip.player) player = clip.player
      else if (clip.fileUrl) {
        player = <audio controls preload="none" src={clip.fileUrl} className="h-9 w-full max-w-[360px]" />
      }
      if (clip.url) actions.push(external(clip.url, `Listen on ${source}`))
      break
    case 'document':
      if (clip.hasFile) actions.push(own(clip.fileUrl, 'Open PDF'))
      else if (clip.url) actions.push(external(clip.url, 'Read'))
      break
    case 'post':
      if (clip.post) {
        // A post the site doesn't show may have no page to read (0357).
        const { href } = clip.post
        if (href) actions.push(isElsewhere(href) ? external(href, 'Read') : own(href, 'Read'))
      } else if (clip.url) actions.push(external(clip.url, `View on ${source}`))
      break
    case 'site':
      if (clip.url) actions.push(external(clip.url, 'Visit'))
      break
    default:
      if (clip.url) actions.push(external(clip.url, 'Read'))
  }
  const saved = clip.copySavedAt ? `Copy saved ${formatClipDate(clip.copySavedAt)}` : ''
  if (!actions.length && !saved && !player) return null
  return (
    <div className={cn('mt-1.5 grid gap-2', className)}>
      {player}
      {actions.length || saved ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] leading-[1.45] text-ink-3">
          {actions.map((a, i) => (
            <span key={i}>{a}</span>
          ))}
          {saved ? <span>{saved}</span> : null}
        </p>
      ) : null}
    </div>
  )
}

/**
 * One card for every kind (0198): media slot, the kind and its facts, title, the author's note,
 * one action. The layout moves the slot; the text always starts in the same place (principle 01).
 * No seal: a clip's record is asked for elsewhere (0094).
 */
const PortfolioCard: FC<{ clip: PortfolioCardClip; layout: PortfolioCardLayout }> = ({ clip, layout }) => {
  const title = portfolioClipTitle(clip)
  if (layout === 'row') {
    return (
      <article className="grid grid-cols-[72px_minmax(0,1fr)] gap-4 border-b border-rule py-3.5">
        <PortfolioMedia clip={clip} small className="size-[72px]" />
        <div className="min-w-0">
          <PortfolioFacts clip={clip} />
          <h3 className="mt-[3px] text-balance text-[17px] font-bold leading-[1.3] tracking-[-0.01em] text-ink">
            {title}
          </h3>
          {clip.note ? <p className="mt-[3px] text-[14px] leading-[1.5] text-ink-2">{clip.note}</p> : null}
          <PortfolioActions clip={clip} />
        </div>
      </article>
    )
  }
  if (layout === 'featured') {
    return (
      <article className="grid items-center gap-x-6 gap-y-3.5 border-rule pb-[18px] pt-1.5 [&+&]:border-t [&+&]:pt-[22px] min-[640px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <PortfolioMedia clip={clip} className="aspect-[3/2] w-full" />
        <div className="min-w-0">
          <PortfolioFacts clip={clip} />
          <h3 className="mt-1.5 text-balance text-[24px] font-bold leading-[1.2] tracking-[-0.02em] text-ink">
            {title}
          </h3>
          {clip.note ? <p className="mt-2 text-[15px] leading-[1.55] text-ink-2">{clip.note}</p> : null}
          <PortfolioActions clip={clip} className="mt-2.5" />
        </div>
      </article>
    )
  }
  return (
    <article className="min-w-0">
      <PortfolioMedia clip={clip} className="aspect-[3/2] w-full" />
      <PortfolioFacts clip={clip} className="mt-2.5" />
      <h3 className="mt-[3px] text-balance text-[15.5px] font-bold leading-[1.3] tracking-[-0.01em] text-ink">
        {title}
      </h3>
      {clip.note ? <p className="mt-1 text-[13.5px] leading-[1.5] text-ink-2">{clip.note}</p> : null}
      <PortfolioActions clip={clip} />
    </article>
  )
}

export default PortfolioCard
