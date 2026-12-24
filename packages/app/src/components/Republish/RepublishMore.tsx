import { useState, type FC } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import type { Migration } from '~/helpers/republishApi'
import { delayedCommitToast } from '~/helpers/toast'

/** Cancel as a delayed commit (0333): `cancelling` while its Undo window is open and it is sent. */
export function useCancelRepublish(m: Pick<Migration, 'site'> | null, cancel: () => Promise<unknown>) {
  const [cancelling, setCancelling] = useState(false)
  const onCancel = () => {
    if (!m) return
    setCancelling(true)
    delayedCommitToast({
      text: `Cancelling the Re-publish of ${m.site}.`,
      commit: async () => {
        try {
          await cancel()
        } finally {
          setCancelling(false)
        }
      },
      undone: () => setCancelling(false),
    })
  }
  return { cancelling, onCancel }
}

/** The Re-publish's More, drawn in every state that hasn't ended (0341). */
const RepublishMore: FC<{ disabled: boolean; onCancel: () => void }> = ({ disabled, onCancel }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button type="button" variant="outline" size="sm" disabled={disabled}>
        More
        <ChevronDown className="ml-0.5 size-3.5" aria-hidden />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-56">
      <DropdownMenuItem onSelect={onCancel}>Cancel the Re-publish</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
)

export default RepublishMore
