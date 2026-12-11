import { FC } from 'react'
import { X } from 'lucide-react'
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet'
import PostManageFields from './PostManageFields'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  postId: string
  postUid: string
}

/** Post envelope as a named guest. The canvas stays the document (0098). */
const PostDetailsGuest: FC<Props> = ({ open, onOpenChange, postId, postUid }) => {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-screen max-w-md overflow-hidden p-0 shadow-none"
      >
        <div className="flex h-full flex-col bg-paper">
          <div className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-5 sm:px-6">
            <SheetTitle className="text-base font-semibold leading-6 text-ink">Details</SheetTitle>
            <button
              type="button"
              className="relative rounded-md text-ink-3 hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              onClick={() => onOpenChange(false)}
            >
              <span className="absolute -inset-2.5" />
              <span className="sr-only">Close</span>
              <X className="h-6 w-6" aria-hidden />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <PostManageFields postId={postId} postUid={postUid} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export default PostDetailsGuest
