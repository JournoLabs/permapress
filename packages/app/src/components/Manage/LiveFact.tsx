import type { FC, ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { dayjs } from '~/helpers'
import { openExternalUrl } from '~/helpers/openExternalUrl'
import type { LivePage } from '~/helpers/livePage'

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
}

/** Keeps the host and the trunc, which are the parts that identify the page. */
function middleTruncate(text: string, max = 60): string {
  if (text.length <= max) return text
  const tail = 18
  return `${text.slice(0, max - tail - 1)}…${text.slice(-tail)}`
}

/** The address is the link: ink, never seal (principle 08). Plain text when there is no host. */
const Address: FC<{ page: LivePage }> = ({ page }) => {
  const text = middleTruncate(page.address)
  if (!page.url) return <span className="font-mono text-[12px] text-ink-3">{text}</span>
  const url = page.url
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      aria-label={`View page: ${page.address} (opens in a new tab)`}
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
}: Omit<Props, 'settled'>): ReactNode {
  if (revokedAt != null) {
    return `Unpublished ${dayjs.unix(revokedAt).format('D MMMM YYYY')}. The host no longer serves this page. The record stays on the network.`
  }
  if (livePage) {
    const address = <Address page={livePage} />
    const published = lastPublishedAt != null ? ` ${dayjs(lastPublishedAt).format('D MMMM YYYY')}` : ''
    if (publishing) {
      return <>Publishing a new version. Until it finishes, {address} shows the previous one.</>
    }
    if (hasEdits) {
      return <>Published{published}. Edited since; {address} still shows the published version.</>
    }
    return <>Published{published} · {address}</>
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
