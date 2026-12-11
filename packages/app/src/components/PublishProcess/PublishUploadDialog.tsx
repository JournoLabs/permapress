import { FC } from 'react'
import { Button } from '~/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '~/components/ui/dialog'
import {
  publishUploadGate,
  uploadConfirmSentence,
  uploadTooLargeSentence,
  type UploadEstimate,
} from '~/helpers/publishCost'

type Props = {
  /** The upload to ask about; null keeps the dialog closed. */
  upload: UploadEstimate | null
  publishesSeparately: boolean
  onCancel: () => void
  onConfirm: () => void
}

/** Seed holds a large publish for the author's yes, and refuses one over its limit. */
const PublishUploadDialog: FC<Props> = ({ upload, publishesSeparately, onCancel, onConfirm }) => {
  const tooLarge = upload != null && publishUploadGate(upload, publishesSeparately) === 'too_large'

  return (
    <Dialog open={upload != null} onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{tooLarge ? 'Too large to publish' : 'Publish a large upload?'}</DialogTitle>
        {upload ? (
          <DialogDescription className="mt-3 text-[13.5px] leading-snug text-ink-2">
            {tooLarge ? uploadTooLargeSentence(upload) : uploadConfirmSentence(upload)}
          </DialogDescription>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {tooLarge ? 'Close' : 'Cancel'}
            </Button>
          </DialogClose>
          {tooLarge ? null : (
            <Button type="button" size="verb" onClick={onConfirm}>
              Publish
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default PublishUploadDialog
