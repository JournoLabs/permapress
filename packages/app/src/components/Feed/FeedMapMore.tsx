import { useId, type FC } from 'react'
import { EllipsisVerticalIcon, TrashIcon } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'

/** The feed map page's More (0097, 0158). Today it holds one verb. */
const FeedMapMore: FC<{
  verb: string
  /** Why the verb is drawn disabled, or null when it isn't. */
  busyFact: string | null
  disabled: boolean
  onDelete: () => void
}> = ({ verb, busyFact, disabled, onDelete }) => {
  const factId = useId()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex size-8 items-center justify-center rounded-full text-ink-3 hover:bg-wash hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        aria-label="More"
      >
        <EllipsisVerticalIcon className="size-4.5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem
          destructive
          className="items-start"
          disabled={disabled || Boolean(busyFact)}
          aria-describedby={busyFact ? factId : undefined}
          onSelect={onDelete}
        >
          <TrashIcon className="mt-0.5 mr-3 size-5" aria-hidden />
          <span className="flex flex-col gap-0.5">
            <span>{verb}</span>
            {busyFact ? (
              <span id={factId} className="text-[11px] font-normal text-ink-3">
                {busyFact}
              </span>
            ) : null}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default FeedMapMore
