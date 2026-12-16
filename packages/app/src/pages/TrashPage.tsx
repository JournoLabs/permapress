import { FC, useState } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import PageHeader from '~/components/Page/PageHeader'
import ListStatus from '~/components/Page/ListStatus'
import { RowDate, seedRowTime } from '~/components/Page/SeedListRow'
import SectionLabel from '~/components/imprint/SectionLabel'
import { Button, underlineActionClass } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { useTrashItems, removeFromTrash, TRASH_KEYS, type TrashEntry, type TrashModel } from '~/helpers/trash'
import { delayedCommitToast, failureToast, outcomeToast } from '~/helpers/toast'
import { usePublishPendingDiff } from '~/hooks/usePublishPendingDiff'
import { cn } from '~/lib/utils'
import { useItem, useDeleteItem } from '@seedprotocol/react'
import { RotateCcwIcon } from 'lucide-react'
import { UNNAMED } from '@permapress/imprint'

const SECTIONS: { model: TrashModel; heading: string; titleField: string; untitled: string }[] = [
  { model: 'Post', heading: 'Posts', titleField: 'title', untitled: UNNAMED.Post },
  { model: 'Identity', heading: 'Identities', titleField: 'displayName', untitled: UNNAMED.Identity },
  { model: 'Publication', heading: 'Publications', titleField: 'name', untitled: UNNAMED.Publication },
  { model: 'Portfolio', heading: 'Portfolios', titleField: 'name', untitled: UNNAMED.Portfolio },
]

const entryKey = (entry: TrashEntry) => entry.seedUid || entry.seedLocalId

const TrashRow: FC<{ section: (typeof SECTIONS)[number]; entry: TrashEntry }> = ({ section, entry }) => {
  const { model, titleField, untitled } = section
  const { item, isLoading } = useItem<any>({
    modelName: model,
    seedLocalId: entry.seedLocalId,
    seedUid: entry.seedUid,
  })
  const { deleteItem, isLoading: isDeleting } = useDeleteItem()
  // Whether it was ever published decides the verb (0033). Revoked counts: the record stands.
  // Edits never published exist only here, so removing them is confirmed too (0237).
  const {
    isPublishedDisplay: published,
    pendingValueChangeCount: unpublishedChanges,
    pendingDiffLoading,
  } = usePublishPendingDiff({
    seedLocalId: entry.seedLocalId,
    seedUid: entry.seedUid,
  })
  const [confirming, setConfirming] = useState(false)
  // Which confirm; kept while the dialog closes so its copy doesn't switch mid-animation.
  const [confirmKind, setConfirmKind] = useState<'draft' | 'changes'>('draft')
  const [removing, setRemoving] = useState(false)

  const handleRestore = async () => {
    await removeFromTrash(model, entry)
  }

  /** Deletes the local item. A failure keeps the entry and says so; the toast stays (0159). */
  const destroy = async (): Promise<boolean> => {
    if (!item) return false
    try {
      await deleteItem(item as never)
    } catch (err) {
      console.warn('Trash delete failed', err)
      failureToast('Couldn’t delete it. It is still in Trash.')
      return false
    }
    await removeFromTrash(model, entry)
    return true
  }

  // Never published: this is the only copy, so the one confirm and the one red fill (0032, 0033).
  const handleDeleteDraft = async () => {
    const done = await destroy()
    setConfirming(false)
    if (done) outcomeToast('Draft deleted.')
  }

  // Published with unpublished changes: the confirm is the guard, so it commits at once (0237).
  const handleRemoveWithChanges = async () => {
    const done = await destroy()
    setConfirming(false)
    if (done) outcomeToast('Removed from this device. The published record stands.')
  }

  // Published: the record stands, so no red and no confirm. Nothing is deleted until the Undo
  // window closes (principle 20, 0158).
  const handleRemove = () => {
    if (unpublishedChanges > 0) {
      setConfirmKind('changes')
      setConfirming(true)
      return
    }
    setRemoving(true)
    delayedCommitToast({
      text: `Removing ${name} from this device…`,
      commit: async () => {
        if (await destroy()) outcomeToast('Removed from this device. The published record stands.')
        else setRemoving(false)
      },
      undone: () => setRemoving(false),
    })
  }

  // Still finding the item: not gone yet, so no "no longer available" and no Remove (0164).
  if (!item && isLoading) {
    return (
      <div className="flex items-center border-b border-rule py-3">
        <span className="text-sm text-ink-3">{model} · …</span>
      </div>
    )
  }

  if (!item) {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-rule py-3">
        <span className="text-sm text-ink-3">{model} no longer available</span>
        <button
          type="button"
          onClick={() => removeFromTrash(model, entry)}
          className={cn(underlineActionClass, 'text-[13px]')}
        >
          Remove from trash
        </button>
      </div>
    )
  }

  const title = (item as unknown as Record<string, unknown>)[titleField]
  const name = (typeof title === 'string' && title) || untitled
  // A post prints its own date; the others print when they were published, else Draft.
  const time = model === 'Post' || item.attestationCreatedAt ? seedRowTime(item) : null

  return (
    <div className="flex items-center justify-between gap-3 border-b border-rule py-3">
      <div className={cn('min-w-0', removing && 'opacity-50')}>
        <span className={cn('font-medium text-ink', removing && 'line-through')}>{name}</span>
        <span className="ml-2 text-sm text-ink-3">
          {model} · {removing ? 'Removing…' : time != null ? <RowDate time={time} /> : 'Draft'}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button type="button" variant="outline" size="chip" disabled={removing} onClick={() => void handleRestore()}>
          <RotateCcwIcon aria-hidden />
          Restore
        </Button>
        {/* Until the publish state is read there is no verb: a wrong one would be confidently wrong. */}
        {pendingDiffLoading ? null : published ? (
          <Button type="button" variant="outline" size="chip" disabled={removing} onClick={handleRemove}>
            Remove from this device
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="chip"
            className="text-danger hover:bg-danger-soft"
            onClick={() => {
              setConfirmKind('draft')
              setConfirming(true)
            }}
          >
            Delete draft
          </Button>
        )}
      </div>
      <Dialog open={confirming} onOpenChange={(open) => !isDeleting && setConfirming(open)}>
        <DialogContent>
          {confirmKind === 'changes' ? (
            <>
              {/* Not Delete draft: the record stands, so no red fill (0032, 0237). */}
              <DialogTitle>Remove {name} from this device?</DialogTitle>
              <DialogDescription className="mt-3 text-[13.5px] leading-snug text-ink-2">
                {name} has {unpublishedChanges === 1 ? 'a change' : `${unpublishedChanges} changes`} that{' '}
                {unpublishedChanges === 1 ? 'was' : 'were'} never published. This device holds the only copy,
                and removing {name} deletes {unpublishedChanges === 1 ? 'it' : 'them'}. The published record
                stands.
              </DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle>Delete this draft?</DialogTitle>
              <DialogDescription className="mt-3 text-[13.5px] leading-snug text-ink-2">
                {name} was never published, so this device holds its only copy. Deleting it can’t be
                undone.
              </DialogDescription>
            </>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" disabled={isDeleting} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            {confirmKind === 'changes' ? (
              <Button type="button" size="verb" disabled={isDeleting} onClick={() => void handleRemoveWithChanges()}>
                {isDeleting ? 'Removing…' : 'Remove from this device'}
              </Button>
            ) : (
              <Button
                type="button"
                variant="destructive"
                size="verb"
                disabled={isDeleting}
                onClick={() => void handleDeleteDraft()}
              >
                {isDeleting ? 'Deleting…' : 'Delete draft'}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

const TrashPage: FC = () => {
  const trash = useTrashItems()
  const hasItems = trash ? SECTIONS.some((s) => trash[TRASH_KEYS[s.model]].length > 0) : false

  return (
    <PageContainer>
      <PageHeader
        title="Trash"
        description="Items you moved to trash. Restore them, delete drafts, or remove published items from this device."
      />
      {/* Empty is a fact only once Trash has been read (0164). */}
      <ListStatus message={trash === undefined ? 'Loading trash…' : null} />
      <div className="mt-8 space-y-8">
        {trash && !hasItems && <p className="text-sm text-ink-3">Trash is empty.</p>}
        {trash &&
          SECTIONS.map((section) => {
            const entries = trash[TRASH_KEYS[section.model]]
            if (entries.length === 0) return null
            return (
              <div key={section.model}>
                <SectionLabel className="mb-0">{section.heading}</SectionLabel>
                <div>
                  {entries.map((entry) => (
                    <TrashRow key={entryKey(entry)} section={section} entry={entry} />
                  ))}
                </div>
              </div>
            )
          })}
      </div>
    </PageContainer>
  )
}

export default TrashPage
