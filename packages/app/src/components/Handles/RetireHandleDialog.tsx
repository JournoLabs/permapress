import { useState, type FC } from 'react'
import { Button } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'

/**
 * Retire a handle (0284, 0303). The verb is ink, not red and not press: retiring keeps the page
 * open for a year; nothing is destroyed. No money comes back.
 */
const RetireHandleDialog: FC<{
  handle: string | null
  /** How the page it opens is named (0285). */
  label: string
  onCancel: () => void
  onRetire: (handle: string) => Promise<void>
}> = ({ handle, label, onCancel, onRetire }) => {
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={!!handle} onOpenChange={(open) => (!open && !busy ? onCancel() : undefined)}>
      <DialogContent role="alertdialog" aria-describedby={undefined}>
        <DialogTitle>Retire @{handle}?</DialogTitle>
        <DialogDescription className="mt-3 space-y-2 text-[13.5px] leading-snug text-ink-2">
          <span className="block">
            It keeps opening <b className="text-ink">{label}</b> for a year, then readers get Not found. Nobody can
            claim it again, you included.
          </span>
        </DialogDescription>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="ghost" disabled={busy}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={async () => {
              if (!handle) return
              setBusy(true)
              try {
                await onRetire(handle)
              } finally {
                setBusy(false)
              }
            }}
          >
            Retire
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default RetireHandleDialog
