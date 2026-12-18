import { useEffect, useRef, type FC, type ReactNode } from 'react'
import {
  portfolioName,
  formatSealDate,
  mediaUrl,
  publicationCoverUrl,
  seedAccent,
  stringField,
  type PortfolioDates,
  type PortfolioOrder,
  type PortfolioView,
  type SeedRef,
} from '@permapress/imprint'
import { watchPortfolioSections } from '../portfolioSectionLinks'
import { HeadBand, HeadMarkRow } from './HeadBand'
import HostFooter from './HostFooter'
import HostMasthead from './HostMasthead'
import PortfolioCard, { type PortfolioCardClip } from './PortfolioCard'
import { PortfolioGallery, PortfolioGrid, PortfolioList } from './PortfolioViews'

export type PortfolioPageSection = {
  id: string
  name: string
  view: PortfolioView
  order: PortfolioOrder
  clips: PortfolioCardClip[]
}

export type PortfolioPageProps = {
  portfolio: SeedRef
  /** Up to three clips above the sections, larger (0200). */
  featured?: PortfolioCardClip[]
  /** Null while the clips are still arriving: nothing is drawn, and nothing claims it is empty (0164). */
  sections: PortfolioPageSection[] | null
  /**
   * A preview of words that are not published (0188): no dateline. The authoring app also passes
   * `cover` and `mark`, because its images are local files until Publish.
   */
  specimen?: boolean
  cover?: ReactNode
  mark?: ReactNode
  /**
   * The record panel's dates (0277) and which of them the head prints (0278). With it, History at the
   * right of the mark row opens `#record-panel`, which the host draws beside the page, and so does the
   * dateline unless dates are set to None (0317). Without it, as in Preview, neither is printed.
   */
  record?: PortfolioRecordDates
}

export type PortfolioRecordDates = {
  /** Unix seconds: the first Publish. */
  publishedAt: number
  /** The newest Publish, when there has been more than one. */
  updatedAt: number | null
  dates: PortfolioDates
}

export type PortfolioHeaderProps = Pick<PortfolioPageProps, 'portfolio' | 'specimen' | 'cover' | 'mark' | 'record'> & {
  /**
   * Manage only (0214); `apps/reader` never passes these. `bandTools` sits inside the band and places
   * itself; `markTool` sits over the mark, which is `relative`; `actions` sits at the right of the
   * mark row.
   */
  bandTools?: ReactNode
  markTool?: ReactNode
  actions?: ReactNode
}

/**
 * History, at the right of the mark row (0317): the way into the record panel whatever the head's
 * dates. The word hides below `sm` and stays the button's name. Ink, never seal blue (principle 08).
 */
const HistoryButton: FC = () => (
  <button
    type="button"
    className="-mr-2.5 inline-flex min-h-11 min-w-11 items-center justify-center gap-[7px] rounded-lg bg-transparent px-2.5 text-[13.5px] font-semibold text-ink-3 hover:bg-wash hover:text-ink"
    popoverTarget="record-panel"
    aria-haspopup="dialog"
  >
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </svg>
    <span className="max-sm:sr-only">History</span>
  </button>
)

/**
 * A portfolio's head: the band (always drawn, 0212), the mark over it, the name and description.
 * `PortfolioPage` draws it; portfolio manage draws it alone above the work (0214).
 */
export const PortfolioHeader: FC<PortfolioHeaderProps> = ({
  portfolio,
  specimen = false,
  cover: coverNode,
  mark: markNode,
  record,
  bandTools,
  markTool,
  actions,
}) => {
  const name = portfolioName(portfolio.data)
  const description = stringField(portfolio.data, 'description')
  const cover = publicationCoverUrl(portfolio.data)
  const logo = mediaUrl(portfolio.data.logo)
  // The uid's colour or a sealed family; never the name (0216).
  const accent = seedAccent('portfolio', portfolio)
  const history = !specimen && record ? <HistoryButton /> : null

  return (
    <>
      {/* The band is always drawn (0212): the cover, or the band from the seed in the mark's colour. */}
      <HeadBand
        kind="portfolio"
        seed={portfolio}
        accent={accent}
        coverUrl={cover}
        coverNode={coverNode}
        bandTools={bandTools}
      />
      <div className="mx-auto w-full max-w-[960px] px-5 sm:px-8">
        {/* The mark overlaps the band by half (0037), so the name starts in one place with or without a cover. */}
        <header className="relative">
          <HeadMarkRow
            kind="identity"
            size={64}
            label={name}
            accent={accent}
            imageUrl={logo}
            node={markNode}
            markTool={markTool}
            actions={
              actions || history ? (
                <>
                  {actions}
                  {history}
                </>
              ) : undefined
            }
          />
          <h1 className="mt-3.5 flex flex-wrap items-center gap-2 text-balance text-[30px] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink">
            {name}
          </h1>
          {description ? (
            <p className="mt-1 max-w-[60ch] text-[15px] leading-[1.55] text-ink-2">{description}</p>
          ) : null}
          {/* The dateline opens the record too; with dates set to None there is no line (0317). */}
          {!specimen && record && record.dates !== 'none' ? (
            <button
              type="button"
              className="mt-2 inline-flex items-center bg-transparent p-0 text-[12.5px] font-normal text-ink-3 hover:underline"
              popoverTarget="record-panel"
              aria-haspopup="dialog"
            >
              Published {formatSealDate(record.publishedAt)}
              {record.dates === 'both' && record.updatedAt ? ` · Updated ${formatSealDate(record.updatedAt)}` : ''}
            </button>
          ) : null}
        </header>
      </div>
    </>
  )
}

/** `pf-{id}` from a uid or local id, safe as an element id and a fragment. */
function anchor(id: string): string {
  return `pf-${id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'section'}`
}

/**
 * A section's label with a rule through it (principle 07, 0038). It is the anchor its link scrolls
 * to, and lands 12px under the row (0276): the row is 44px.
 */
const SectionLabel: FC<{ id: string; children: ReactNode }> = ({ id, children }) => (
  <h2
    id={id}
    className="mb-3.5 mt-9 flex scroll-mt-[56px] items-center gap-3 text-[12px] font-bold uppercase tracking-[0.06em] text-ink-3 after:flex-1 after:border-t after:border-rule after:content-['']"
  >
    {children}
  </h2>
)

const LINK =
  '-mb-px whitespace-nowrap border-b-2 border-transparent px-2.5 pb-2.5 pt-3 text-[14px] font-semibold text-ink-2 no-underline hover:text-ink'

/**
 * The links under the head (0200): present at two or more sections, Featured included. They stick
 * as the reader scrolls and mark the section in view; they scroll the page and hide nothing. Top
 * sits at the right end, outside the list that scrolls sideways, and shows once the row has stuck
 * (0276). In the authoring app's Preview the frame makes links inert (0179); these stay live, and
 * the same script scrolls them. On the site, the route's page script runs it.
 */
const SectionLinks: FC<{ links: { id: string; name: string }[] }> = ({ links }) => {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => (ref.current ? watchPortfolioSections(ref.current) : undefined), [links])
  return (
    <nav
      ref={ref}
      aria-label="Sections"
      data-portfolio-links=""
      className="sticky top-0 z-10 -mx-5 mt-[26px] flex items-stretch border-b border-rule bg-paper pl-5 sm:-mx-8 sm:px-8"
    >
      {/* The marker scrolls this list to keep the current link in view; it is their offset parent. */}
      <div
        data-portfolio-list=""
        className="relative flex min-w-0 flex-1 gap-0.5 overflow-x-auto [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [scrollbar-width:none] sm:[mask-image:none] [&::-webkit-scrollbar]:hidden"
      >
        {links.map((link, i) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            data-preview-live=""
            aria-current={i === 0 ? 'true' : undefined}
            className={`${LINK} aria-[current=true]:border-ink aria-[current=true]:text-ink`}
          >
            {link.name}
          </a>
        ))}
      </div>
      {/* Its space is held while hidden, so the links never shift. Inert until the script shows it. */}
      <a
        href="#"
        data-portfolio-top=""
        data-preview-live=""
        aria-label="Back to top"
        inert
        className={`${LINK} relative ml-1.5 flex flex-none items-center gap-[5px] pl-3.5 pr-5 opacity-0 transition-opacity duration-[var(--motion-fade)] ease-[var(--motion-fade-ease)] before:absolute before:left-0 before:top-1/2 before:-mt-2 before:h-4 before:border-l before:border-rule before:content-[''] data-[shown]:opacity-100 sm:pr-2.5`}
      >
        <span aria-hidden="true" className="text-[13px]">
          ↑
        </span>
        Top
      </a>
    </nav>
  )
}

const SectionBody: FC<{ section: PortfolioPageSection }> = ({ section }) => {
  if (section.view === 'grid') return <PortfolioGrid clips={section.clips} />
  if (section.view === 'gallery') return <PortfolioGallery clips={section.clips} />
  return <PortfolioList clips={section.clips} order={section.order} />
}

/**
 * A portfolio's public page (0198, 0200): the head, section links, Featured, then each section in
 * the view its author chose. A live index (principle 32): its clips are not the portfolio's
 * version. `apps/reader` serves it; the authoring app's Preview typesets the same component (0188).
 */
const PortfolioPage: FC<PortfolioPageProps> = ({
  portfolio,
  featured = [],
  sections,
  specimen = false,
  cover: coverNode,
  mark: markNode,
  record,
}) => {
  const shown = (sections ?? []).filter((s) => s.clips.length > 0)
  const links = [
    ...(featured.length ? [{ id: 'pf-featured', name: 'Featured' }] : []),
    ...shown.map((s) => ({ id: anchor(s.id), name: s.name || 'Untitled' })),
  ]

  return (
    <>
      <HostMasthead />
      <PortfolioHeader portfolio={portfolio} specimen={specimen} cover={coverNode} mark={markNode} record={record} />
      <main className="mx-auto w-full max-w-[960px] px-5 pb-12 sm:px-8">

        {links.length >= 2 ? <SectionLinks links={links} /> : null}

        {featured.length ? (
          <>
            <SectionLabel id="pf-featured">Featured</SectionLabel>
            {featured.map((clip) => (
              <PortfolioCard key={clip.id} clip={clip} layout="featured" />
            ))}
          </>
        ) : null}

        {shown.map((section) => (
          <section key={section.id}>
            <SectionLabel id={anchor(section.id)}>{section.name || 'Untitled'}</SectionLabel>
            <SectionBody section={section} />
          </section>
        ))}

        {sections != null && shown.length === 0 && featured.length === 0 ? (
          <div className="mt-9 border-t border-rule py-9 text-[14.5px] leading-relaxed text-ink-2">
            <p className="text-[15.5px] font-bold tracking-[-0.015em] text-ink">No work yet</p>
            <p className="mt-1.5 max-w-[44ch]">
              {specimen
                ? 'Nothing has been added to this portfolio yet.'
                : 'This portfolio has a permanent record. Nothing has been added to it yet.'}
            </p>
          </div>
        ) : null}
      </main>
      <HostFooter />
    </>
  )
}

export default PortfolioPage
