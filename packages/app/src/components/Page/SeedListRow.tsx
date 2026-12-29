import type { CSSProperties, FC, ReactNode } from 'react'
import { useItem } from '@seedprotocol/react'
import type { IItem } from '@seedprotocol/sdk'
import { EllipsisVerticalIcon, Pencil, TrashIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { dayjs } from '~/helpers'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import OpenEasAttestationMenuItem from '~/components/Seed/OpenEasAttestationMenuItem'
import { Row, State, StateAction, StateTag } from '~/components/imprint'
import { moveToTrash, type TrashModel } from '~/helpers/trash'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'
import { useRunHold } from '~/hooks/useRunHold'

/**
 * A list row's item: the list's own copy until `useItem` answers, so a row draws on its first
 * render and never comes back empty after a remount. `useItem` is what re-renders the row when a
 * property changes; the list does not.
 */
export function useListRowItem(model: TrashModel, listItem: IItem<any>): IItem<any> {
  // `<any>` keeps tsc from relating two IItem instantiations (see OwnedListRows).
  const { item } = useItem<any>({ modelName: model, seedLocalId: listItem.seedLocalId, seedUid: listItem.seedUid })
  return item ?? listItem
}

/**
 * The day a row prints: a post's `datePublished` when it parses, else when the seed was attested,
 * else when it was made here. Null when none is known; a row prints no date rather than today's.
 */
export function seedRowTime(item: IItem<any>): number | null {
  const raw = (item as { datePublished?: unknown }).datePublished
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw.trim())
    if (!Number.isNaN(parsed)) return parsed
  }
  return item.attestationCreatedAt || (item as { createdAt?: number }).createdAt || null
}

export const RowDate: FC<{ time: number }> = ({ time }) => (
  <time dateTime={new Date(time).toISOString()}>{dayjs(time).format('MMM D, YYYY')}</time>
)

/** Pieces of a row's meta line, joined by middots. Empty pieces drop out. */
export const RowMeta: FC<{ parts: ReactNode[] }> = ({ parts }) => (
  <>
    {parts
      .filter((p) => p != null && p !== false && p !== '')
      .map((p, i) => (
        <span key={i} className="contents">
          {i > 0 && <span aria-hidden>·</span>}
          {p}
        </span>
      ))}
  </>
)

type RowStateProps = {
  seedLocalId: string
  seedUid?: string
  /** A published row's tag: posts and identities say Published, titles and portfolios Live. */
  published: 'published' | 'live'
  /** When set, a published row with unpublished edits offers *Publish N changes*, which calls it. */
  onPublishChanges?: () => void
}

/** The state cell (0013): a fact or one action. `…` until the publish state has been read. */
export const SeedRowState: FC<RowStateProps> = ({ seedLocalId, seedUid, published, onPublishChanges }) => {
  const { pendingValueChangeCount, pendingDiffLoading, isPublishedDisplay } = usePublishPendingDiff({
    seedLocalId,
    seedUid,
  })
  if (pendingDiffLoading) return <span className="text-[12.5px] text-ink-3">…</span>
  if (!isPublishedDisplay) return <StateTag kind="draft">Draft</StateTag>
  if (onPublishChanges && pendingValueChangeCount > 0) {
    return (
      <StateAction
        onClick={(e) => {
          e.stopPropagation()
          onPublishChanges()
        }}
      >
        Publish {pendingValueChangeCount} {pendingValueChangeCount === 1 ? 'change' : 'changes'}
      </StateAction>
    )
  }
  return <StateTag kind={published}>{published === 'live' ? 'Live' : 'Published'}</StateTag>
}

type SeedListRowProps = {
  model: TrashModel
  item: IItem<any>
  href: string
  /** The menu's first entry; identities open rather than edit. */
  openLabel?: string
  /** The row's accessible name. */
  label: string
  title: ReactNode
  titleClassName?: string
  mark: ReactNode
  meta: ReactNode
  state: ReactNode
  /** In place of `state`, controls wide enough to take a line of their own on a phone. */
  actions?: ReactNode
  style?: CSSProperties
}

/**
 * One row of a list page (Posts, Publications, Portfolios, Identities): the whole row opens the
 * item, and the menu offers open, the EAS attestation and Move to trash (0159).
 */
const SeedListRow: FC<SeedListRowProps> = ({
  model,
  item,
  href,
  openLabel = 'Edit',
  label,
  title,
  titleClassName,
  mark,
  meta,
  state,
  actions,
  style,
}) => {
  const navigate = useNavigate()
  const trashHold = useRunHold(item.seedLocalId)
  return (
    <Row
      onClick={() => navigate(href)}
      style={style}
      aria-label={label}
      className={actions ? 'flex-wrap sm:flex-nowrap' : undefined}
    >
      <Row.Mark>{mark}</Row.Mark>
      <Row.Body title={title} titleClassName={titleClassName} meta={meta} />
      {actions ? (
        <div
          data-claim-actions
          className="order-last flex basis-full flex-wrap items-center gap-x-3.5 gap-y-2 pl-[53px] empty:hidden sm:order-none sm:basis-auto sm:pl-0"
          onClick={(e) => e.stopPropagation()}
        >
          {actions}
        </div>
      ) : null}
      <Row.State>
        {actions ? null : <State>{state}</State>}
        <Row.Menu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center rounded-md p-1 text-ink-3 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Open ${model.toLowerCase()} options`}
                onClick={(e) => e.stopPropagation()}
              >
                <EllipsisVerticalIcon className="h-5 w-5" aria-hidden />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem asChild>
                <Link to={href} className="flex items-center px-4 py-2">
                  <Pencil className="mr-3 h-5 w-5 text-ink-3" aria-hidden />
                  {openLabel}
                </Link>
              </DropdownMenuItem>
              <OpenEasAttestationMenuItem seedLocalId={item.seedLocalId} seedUid={item.seedUid} />
              <DropdownMenuItem
                destructive
                // Held, the reason stays legible: only the verb greys out (0262).
                className="flex items-start px-4 py-2 cursor-pointer data-[disabled]:opacity-100"
                disabled={Boolean(trashHold)}
                onSelect={() => void moveToTrash(model, item)}
              >
                <TrashIcon className="mt-0.5 mr-3 h-5 w-5" aria-hidden />
                <span className="flex flex-col gap-0.5">
                  <span className={trashHold ? 'text-ink-3' : undefined}>Move to trash</span>
                  {trashHold ? <span className="text-[11px] font-normal text-ink-3">{trashHold}</span> : null}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Row.Menu>
      </Row.State>
    </Row>
  )
}

export default SeedListRow
