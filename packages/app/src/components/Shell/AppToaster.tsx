import type { FC } from 'react'
import { Toaster } from 'sonner'
import { inkVerbClass } from '~/components/ui/button'
import { cn } from '~/lib/utils'

/** A toast's Undo or Dismiss: an underlined ink word (0159). */
const toastActionClass = cn(inkVerbClass, 'shrink-0 whitespace-nowrap')

/** One toast at a time, bottom of the content column, ink on paper, no icon or colour (0159). */
const AppToaster: FC = () => (
  <Toaster
    position="bottom-center"
    visibleToasts={1}
    className="imprint-toaster"
    toastOptions={{
      unstyled: true,
      classNames: {
        toast:
          'flex w-full items-center gap-4 border border-rule bg-paper px-3.5 py-[11px] text-[13.5px] leading-snug text-ink shadow-[0_8px_24px_rgb(15_20_25/0.06)]',
        content: 'min-w-0 flex-1',
        icon: 'hidden',
        actionButton: toastActionClass,
        cancelButton: toastActionClass,
      },
    }}
  />
)

export default AppToaster
