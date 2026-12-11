import type { FC } from 'react'
import { Loader2 } from 'lucide-react'

type ListStatusProps = {
  /** What the list is waiting for, or null when it is waiting for nothing. */
  message: string | null
}

/**
 * The status line between a list page's header and its rule (0164). It is always there and always
 * 40px tall, so a message coming or going never moves the rows: loading never replaces content.
 */
const ListStatus: FC<ListStatusProps> = ({ message }) => (
  <div className="flex h-10 items-center gap-2 text-[13px] text-ink-3" role="status" aria-live="polite">
    {message ? (
      <>
        <Loader2 className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin" aria-hidden />
        {message}
      </>
    ) : null}
  </div>
)

export default ListStatus
