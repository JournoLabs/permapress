import { useRef, type FC } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import { usePublicPage, type PublicPage } from '~/hooks/usePublicPage'
import { cn } from '~/lib/utils'

type PageLinkProps = {
  page: PublicPage | null
  onCheckAgain: () => void
  title: string
  /** The page came up while the author watched, so its link fades in (0166). */
  arrived?: boolean
  /** Where it sits and its size, in every state. */
  className?: string
  /** The link's and *Check again*'s own look. */
  linkClassName: string
}

/**
 * A published post's page (0182, 0290): *Waiting for the page…* while the host catches up, then
 * *View page*. *Check again* when the host still has nothing after the probe window.
 */
export const PageLink: FC<PageLinkProps> = ({
  page,
  onCheckAgain,
  title,
  arrived = false,
  className,
  linkClassName,
}) => {
  const waited = useRef(false)
  if (!page) return null

  if (page.state === 'waiting') {
    waited.current = true
    return (
      <span className={cn('flex items-center gap-1.5 text-ink-3', className)} role="status">
        <span
          className="size-3 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none"
          aria-hidden
        />
        Waiting for the page…
      </span>
    )
  }

  if (page.state === 'late') {
    return (
      <button
        type="button"
        onClick={onCheckAgain}
        title="The host hasn’t put this page up yet."
        aria-label={`Check again for the page: ${title}`}
        className={cn('border-0 bg-transparent', linkClassName, className)}
      >
        Check again
      </button>
    )
  }

  const url = page.url
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`View page: ${title} (opens in a new tab)`}
      onClick={(e) => {
        e.preventDefault()
        void openExternalUrl(url)
      }}
      className={cn((waited.current || arrived) && 'imprint-fade-in', linkClassName, className)}
    >
      View page
      <ArrowUpRight className="ml-0.5 inline size-3 align-[-1px]" aria-hidden />
    </a>
  )
}

type Props = {
  seedUid: string | null
  /** The address built from the run (0182); null when there is no page or no host. */
  url: string | null
  /** Published recently enough that the host may not have it yet (0290). */
  recent: boolean
  /** The run sealed after the list loaded, so its link fades in (0166). */
  arrived: boolean
  title: string
}

/** A published run's right column in Runs. */
const RunPageLink: FC<Props> = ({ seedUid, url, recent, arrived, title }) => {
  const { page, checkAgain } = usePublicPage({ seedUid, url, recent })
  return (
    <PageLink
      page={page}
      onCheckAgain={checkAgain}
      title={title}
      arrived={arrived}
      className="shrink-0 self-center text-[12.5px]"
      linkClassName="whitespace-nowrap px-0.5 py-1 font-semibold text-ink-2 underline-offset-[3px] hover:text-ink hover:underline focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    />
  )
}

export default RunPageLink
