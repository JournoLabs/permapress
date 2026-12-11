import type { FC, ReactNode } from 'react'
import { Info } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'

type Props = {
  /** The button's accessible name, e.g. *About Which items*. */
  label: string
  children: ReactNode
  align?: 'start' | 'center' | 'end'
}

/**
 * An ink ⓘ beside a heading; click opens the explanation on a paper popover. Click, not hover:
 * touch screens have no hover (0130, 0297).
 */
const InfoPopover: FC<Props> = ({ label, children, align = 'start' }) => (
  <Popover>
    <PopoverTrigger
      type="button"
      aria-label={label}
      className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-wash hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Info aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </PopoverTrigger>
    <PopoverContent
      align={align}
      className="w-auto max-w-80 space-y-2 rounded-none p-3 text-[12.5px] leading-snug text-ink-2"
    >
      {children}
    </PopoverContent>
  </Popover>
)

export default InfoPopover
