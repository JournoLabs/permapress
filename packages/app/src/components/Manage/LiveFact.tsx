import type { FC, ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { hostAddress } from '@permapress/imprint'
import { dayjs } from '~/helpers'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import type { LivePage } from '~/helpers/livePage'
import type { PublicPage } from '~/hooks/usePublicPage'

type Props = {
  livePage: LivePage | null
  hasPublishedAnchor: boolean
  /** Unix seconds; the seed was unpublished (0085). */
  revokedAt: number | null
  lastPublishedAt: number | null
  hasEdits: boolean
  publishing: boolean
  /** The item and its publish state have loaded. Until then the line is held empty (0213). */
  settled: boolean
  /**
   * Whether the host serves the page yet (0290), for a post. Until it does, the address is not a
   * link. Omitted on the manage pages, whose address is a link as soon as there is one.
   */
  page?: PublicPage | null
  onCheckAgain?: () => void
}

/** Keeps the host and the trunc, which are the parts that identify the page. */
function middleTruncate(text: string, max = 60): string {
  if (text.length <= max) return text
  const tail = 18
  return `${text.slice(0, max - tail - 1)}…${text.slice(-tail)}`
}

/** The address is the link: ink, never seal (principle 08). Plain text when there is no host. */
const Address: FC<{ page: LivePage; url: string | null }> = ({ page, url }) => {
  // Once the host answers, its path is the address: it knows the canonical home (0290).
  const address = url ? hostAddress(url) : page.address
  const text = middleTruncate(address)
  if (!url) return <span className="font-mono text-[12px] text-ink-3">{text}</span>
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      aria-label={`View page: ${address} (opens in a new tab)`}
      onClick={(e) => {
        e.preventDefault()
        void openExternalUrl(url)
      }}
      className="break-all font-mono text-[12px] text-ink-2 underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      {text}
      <ArrowUpRight className="ml-0.5 inline size-3 align-[-1px]" aria-hidden />
    </a>
  )
}

/**
 * After the address while the host hasn't served the page yet (0290): a word, never a colour.
 * `lead` ends the sentence before it when the sentence has no full stop of its own.
 */
const HostState: FC<{ page?: PublicPage | null; onCheckAgain?: () => void; lead?: string }> = ({
  page,
  onCheckAgain,
  lead = ' ',
}) => {
  if (page?.state === 'waiting') {
    return (
      <span className="ml-2 inline-flex items-center gap-1.5 align-bottom" role="status">
        <span
          className="size-3 animate-spin rounded-full border-2 border-line border-t-ink motion-reduce:animate-none"
          aria-hidden
        />
        Waiting for the page…
      </span>
    )
  }
  if (page?.state === 'late') {
    return (
      <>
        {lead}The host hasn’t put the page up yet.{' '}
        <button
          type="button"
          onClick={onCheckAgain}
          className="border-0 bg-transparent p-0 font-semibold text-ink-2 underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Check again
        </button>
      </>
    )
  }
  return null
}

/**
 * The sentence once the state is known (0182, 0188). Null when there is no address to name yet and
 * the item is not a draft, as during a first publish.
 */
function sentence({
  livePage,
  hasPublishedAnchor,
  revokedAt,
  lastPublishedAt,
  hasEdits,
  publishing,
  page,
  onCheckAgain,
}: Omit<Props, 'settled'>): ReactNode {
  if (revokedAt != null) {
    return `Unpublished ${dayjs.unix(revokedAt).format('D MMMM YYYY')}. The host no longer serves this page. The record stays on the network.`
  }
  if (livePage) {
    const url = page === undefined ? livePage.url : page?.state === 'ready' ? page.url : null
    const address = <Address page={livePage} url={url} />
    const published = lastPublishedAt != null ? ` ${dayjs(lastPublishedAt).format('D MMMM YYYY')}` : ''
    if (publishing) {
      return <>Publishing a new version. Until it finishes, {address} shows the previous one.</>
    }
    if (hasEdits) {
      return (
        <>
          Published{published}. Edited since; {address} still shows the published version.
          <HostState page={page} onCheckAgain={onCheckAgain} />
        </>
      )
    }
    return (
      <>
        Published{published} · {address}
        <HostState page={page} onCheckAgain={onCheckAgain} lead=". " />
      </>
    )
  }
  if (!hasPublishedAnchor && !publishing) return 'Not published. The address is set when you publish.'
  return null
}

/**
 * The one sentence about the live page on the post editor and the manage pages. Its line is always
 * drawn and held empty until the item has loaded, so the name above never moves and the line never
 * says *Not published* about a page it hasn't checked (0213).
 */
const LiveFact: FC<Props> = ({ settled, ...state }) => (
  <p className="mt-2 min-h-[1.55em] text-[12.5px] leading-[1.55] text-ink-3">
    {settled ? sentence(state) : null}
  </p>
)

export default LiveFact
