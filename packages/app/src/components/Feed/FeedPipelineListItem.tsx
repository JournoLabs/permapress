import type { FC } from 'react'
import { EllipsisVerticalIcon, Pencil, TrashIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { UNNAMED, resolveAccent, shortenHex } from '@permapress/imprint'
import { Mark, Row, State, StateFact, StateTag } from '~/components/imprint'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import type { FeedPipelineResponse } from '~/helpers/autoPublishApi'
import { republishBlocksDelete, tabLabel } from '~/helpers/republishView'
import {
  DELETE_REPUBLISH_FACT,
  isKeyExposed,
  isPremiumEnded,
  KEY_EXPOSED_FACT,
  PREMIUM_ENDED_LIST_FACT,
} from '~/helpers/feedPipelineFacts'
import { cn } from '~/lib/utils'

type Props = {
  pipeline: FeedPipelineResponse
  publicationName?: string
  /**
   * The title's colour as the Publications list draws it (`resolveAccent` with its sealed family).
   * Without it, the uid's colour.
   */
  accent?: string
  /** Deleting, behind its Undo window (0158). */
  pending?: boolean
  onDelete: () => void
}

function truncateUrl(url: string, max = 48): string {
  if (url.length <= max) return url
  return `${url.slice(0, max - 1)}…`
}

type DraftProps = {
  draftId: string
  publicationName?: string
  feedUrl?: string
  publicationSeedUid?: string
  /** As on `FeedPipelineListItem`. */
  accent?: string
  pending?: boolean
  onDelete: () => void
}

const pendingProps = {
  className: 'cursor-default [&>:not(:last-child)]:opacity-45',
  'aria-busy': true,
}
const PENDING_TITLE = 'line-through decoration-line'

const PendingState: FC = () => (
  <Row.State>
    <State>
      <StateFact>Deleting…</StateFact>
    </State>
  </Row.State>
)

/** The standard row More (0097, 0158): Edit, a rule, then the delete, named for what it deletes. */
const RowMore: FC<{
  noun: string
  href: string
  verb: string
  onDelete: () => void
  /** Why the delete is drawn disabled, in place of the verb's action. */
  deleteFact?: string | null
}> = ({ noun, href, verb, onDelete, deleteFact }) => (
  <Row.Menu>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center rounded-md p-1 text-ink-3 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Open ${noun} options`}
          onClick={(e) => e.stopPropagation()}
        >
          <EllipsisVerticalIcon className="h-5 w-5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem asChild>
          <Link to={href} className="flex items-center px-4 py-2">
            <Pencil className="mr-3 h-5 w-5 text-ink-3" aria-hidden />
            Edit
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          destructive
          className="flex items-start px-4 py-2 cursor-pointer"
          disabled={Boolean(deleteFact)}
          onSelect={onDelete}
        >
          <TrashIcon className="mt-0.5 mr-3 h-5 w-5" aria-hidden />
          <span className="flex flex-col gap-0.5">
            <span>{verb}</span>
            {deleteFact ? <span className="text-[11px] font-normal text-ink-3">{deleteFact}</span> : null}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </Row.Menu>
)

export const FeedMapDraftListItem: FC<DraftProps> = ({
  draftId,
  publicationName,
  feedUrl,
  publicationSeedUid,
  accent: accentProp,
  pending = false,
  onDelete,
}) => {
  const navigate = useNavigate()
  const href = `/auto-publish/draft/${encodeURIComponent(draftId)}`
  const title = publicationName?.trim() || UNNAMED.Publication
  const accent = accentProp ?? resolveAccent('publication', { seedUid: publicationSeedUid })

  return (
    <Row
      onClick={pending ? undefined : () => navigate(href)}
      style={accent ? { ['--pub' as string]: accent } : undefined}
      aria-label={`${title} draft`}
      {...(pending ? pendingProps : null)}
    >
      <Row.Mark>
        <Mark kind="pub" title={title} accent={accent} />
      </Row.Mark>
      <Row.Body
        title={title}
        titleClassName={cn(!publicationName?.trim() && 'text-ink-3', pending && PENDING_TITLE)}
        meta={
          feedUrl?.trim() ? (
            <span className="truncate font-mono text-[12.5px]">{truncateUrl(feedUrl)}</span>
          ) : (
            <span>No feed URL yet</span>
          )
        }
      />
      {pending ? (
        <PendingState />
      ) : (
        <Row.State>
          <State>
            <StateTag kind="draft">Draft</StateTag>
          </State>
          <RowMore noun="draft" href={href} verb="Delete draft" onDelete={onDelete} />
        </Row.State>
      )}
    </Row>
  )
}

const FeedPipelineListItem: FC<Props> = ({
  pipeline,
  publicationName,
  accent: accentProp,
  pending = false,
  onDelete,
}) => {
  const navigate = useNavigate()
  const href = `/auto-publish/${pipeline.id}`
  const title = publicationName?.trim() || shortenHex(pipeline.publicationSeedUid)
  const accent = accentProp ?? resolveAccent('publication', { seedUid: pipeline.publicationSeedUid })
  const premiumEnded = isPremiumEnded(pipeline)
  const keyExposed = isKeyExposed(pipeline)
  const republishGoing = pipeline.republish?.status === 'running' || pipeline.republish?.status === 'paused'

  return (
    <Row
      onClick={pending ? undefined : () => navigate(href)}
      style={{ ['--pub' as string]: accent }}
      aria-label={title}
      {...(pending ? pendingProps : null)}
    >
      <Row.Mark>
        <Mark kind="pub" title={title} accent={accent} />
      </Row.Mark>
      <Row.Body
        title={title}
        titleClassName={cn(!publicationName?.trim() && 'text-ink-3', pending && PENDING_TITLE)}
        meta={
          <>
            {pipeline.feedUrl ? (
              <span className="truncate font-mono text-[12.5px]">{truncateUrl(pipeline.feedUrl)}</span>
            ) : (
              <span>No feed</span>
            )}
            {republishGoing ? (
              <>
                <span aria-hidden>·</span>
                <span className="whitespace-nowrap text-ink-3">{tabLabel(pipeline.republish)}</span>
              </>
            ) : null}
            {keyExposed ? (
              <>
                <span aria-hidden>·</span>
                {/* Turned off when PermaPress stopped using the owner's key (0313). */}
                <span className="whitespace-nowrap text-ink-3">{KEY_EXPOSED_FACT}</span>
              </>
            ) : premiumEnded ? (
              <>
                <span aria-hidden>·</span>
                {/* Turned off when the subscription ended (0222): a fact, not an error. */}
                <span className="whitespace-nowrap text-ink-3">{PREMIUM_ENDED_LIST_FACT}</span>
              </>
            ) : pipeline.lastError ? (
              <>
                <span aria-hidden>·</span>
                <span className="line-clamp-1 max-w-[28ch]">
                  {pipeline.lastError}
                </span>
              </>
            ) : null}
            {pipeline.heldAuthorCount ? (
              <>
                <span aria-hidden>·</span>
                {/* Items waiting for the author to say who wrote them (0184, 0138). */}
                <span className="whitespace-nowrap text-ink-3">
                  {pipeline.heldAuthorCount} waiting
                </span>
              </>
            ) : null}
          </>
        }
      />
      {pending ? (
        <PendingState />
      ) : (
        <Row.State>
          <State>
            {pipeline.enabled ? (
              <StateTag kind="live">On</StateTag>
            ) : (
              <StateFact>Paused</StateFact>
            )}
          </State>
          <RowMore
            noun="auto-publish"
            href={href}
            verb="Delete"
            onDelete={onDelete}
            deleteFact={republishBlocksDelete(pipeline.republish) ? DELETE_REPUBLISH_FACT : null}
          />
        </Row.State>
      )}
    </Row>
  )
}

export default FeedPipelineListItem
