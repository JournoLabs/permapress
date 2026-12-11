import { FC, useCallback } from 'react'
import type { PublishCostEstimate } from '@seedprotocol/publish'
import { Button } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import { confirmCostSentence } from '~/helpers/publishCost'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  estimate?: PublishCostEstimate | null
}

const NewVersionConfirmDialog: FC<Props> = ({ open, onOpenChange, onConfirm, estimate }) => {
  const handleConfirm = useCallback(() => {
    onConfirm()
    onOpenChange(false)
  }, [onConfirm, onOpenChange])

  const costLine = confirmCostSentence(estimate, 'snapshot')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Publish new version?</DialogTitle>
        <DialogDescription className="mt-3 space-y-2 text-[13.5px] leading-snug text-ink-2">
          <p>
            This creates a new on-chain version for this item and re-attests every field that has a
            value. Empty optional fields are not included—it is a snapshot of filled data, not every
            column.
          </p>
          <p>
            Use this for a deliberate release or when you want a full snapshot, not just your latest
            edits.
          </p>
        </DialogDescription>
        {costLine ? (
          <p className="mt-3 text-[12.5px] leading-snug text-ink-3">{costLine}</p>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" size="verb" onClick={handleConfirm}>
            Publish new version
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default NewVersionConfirmDialog
