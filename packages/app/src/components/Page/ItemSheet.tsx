import { FC, ReactNode, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { motionMs } from '~/helpers/motion'

/**
 * What the sheet draws: the selection while there is one, and the last one while the sheet slides
 * out. Worked out during render, so selecting another row replaces the contents in the same frame
 * and the sheet doesn't move.
 */
export function useSheetPresence<T>(value: T | null): { shown: T | null; closing: boolean; onClosed: () => void } {
  const [shown, setShown] = useState<T | null>(value)
  if (value !== null && value !== shown) setShown(value)
  const onClosed = () => setShown(null)
  return { shown: value ?? shown, closing: value === null && shown !== null, onClosed }
}

/**
 * The right-hand paper sheet (0202) on 0098's motion: it slides in from the right, and back out
 * before it unmounts. Not a modal: the rows stay usable beside it.
 */
export const ItemSheetFrame: FC<{
  closing: boolean
  onClosed: () => void
  /** Escape, unless something inside the sheet (a menu, a select) took it first. */
  onClose: () => void
  labelledBy: string
  children: ReactNode
}> = ({ closing, onClosed, onClose, labelledBy, children }) => {
  const ref = useRef<HTMLElement>(null)

  // index.css pads `#app-content` and hides the left nav while a sheet is open, keyed off this.
  useEffect(() => {
    const root = document.documentElement
    if (closing) delete root.dataset.itemSheet
    else root.dataset.itemSheet = 'open'
    return () => {
      delete root.dataset.itemSheet
    }
  }, [closing])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => {
    if (!closing) return
    const el = ref.current
    let done = false
    const finish = () => {
      if (done) return
      done = true
      onClosed()
    }
    const onEnd = (e: TransitionEvent) => {
      if (e.target === el && e.propertyName === 'transform') finish()
    }
    el?.addEventListener('transitionend', onEnd)
    // Under reduced motion the tokens are 0 and no transition ends.
    const wide = window.matchMedia('(min-width: 640px)').matches
    const timer = window.setTimeout(finish, motionMs(wide ? '--motion-sheet-wide' : '--motion-sheet') + 50)
    return () => {
      el?.removeEventListener('transitionend', onEnd)
      window.clearTimeout(timer)
    }
    // `onClosed` is a new closure each render; only the start of closing matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing])
  return (
    <aside
      ref={ref}
      role="dialog"
      aria-modal={false}
      aria-labelledby={labelledBy}
      data-state={closing ? 'closed' : 'open'}
      inert={closing}
      className="portfolio-item-sheet fixed inset-y-0 right-0 z-50 w-full overflow-y-auto border-l border-rule bg-paper px-[22px] pt-4 pb-12 min-[1000px]:w-[420px]"
    >
      {children}
    </aside>
  )
}

/** The sheet's top line, and its × (0202). */
export const SheetHeader: FC<{ onClose: () => void; children: ReactNode }> = ({ onClose, children }) => (
  <div className="mb-3 flex items-center justify-between gap-2.5">
    {children}
    <button
      type="button"
      onClick={onClose}
      className="grid size-[30px] place-items-center rounded-full text-ink-3 hover:bg-wash hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <span className="sr-only">Close</span>
      <X className="size-5" aria-hidden />
    </button>
  </div>
)
