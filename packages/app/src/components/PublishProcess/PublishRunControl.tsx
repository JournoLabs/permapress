import { FC, useEffect, useState } from 'react'
import { Popover, PopoverAnchor, PopoverContent } from '~/components/ui/popover'
import { Sheet, SheetContent, SheetTitle } from '~/components/ui/sheet'
import PublishRunChip from './PublishRunChip'
import PublishRunInspector from './PublishRunInspector'
import { usePublishRun } from './usePublishRun'

type Props = {
  seedLocalId: string
  /** True from click through preflight until the machine is active. */
  isStarting?: boolean
  kicker?: string
  title?: string
}

/** Below this width (px) the inspector, and Publish's byline question (0249), open as a bottom sheet. */
export const SHEET_BELOW_WIDTH = 640

export function usePreferSheet(sheetBelowWidth: number): boolean {
  const [preferSheet, setPreferSheet] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia(`(max-width: ${sheetBelowWidth}px)`).matches
  })

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${sheetBelowWidth}px)`)
    const onChange = () => setPreferSheet(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [sheetBelowWidth])

  return preferSheet
}

/**
 * Chip in the Publish slot + guest inspector (Popover / Sheet).
 * Renders nothing when no run is active and preflight is idle.
 */
const PublishRunControl: FC<Props> = ({
  seedLocalId,
  isStarting = false,
  kicker = 'Run',
  title,
}) => {
  const preferSheet = usePreferSheet(SHEET_BELOW_WIDTH)
  const run = usePublishRun(seedLocalId, { isStarting })
  const runActive = run.isActive

  // Opens from the chip, never by itself: the chip and the Running card show the run (0262). Closes
  // when the run ends.
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!runActive) setOpen(false)
  }, [runActive])

  if (!runActive || !seedLocalId) return null

  const chip = (
    <PublishRunChip
      label={run.stepLabel}
      live={!run.isError}
      // Not while Retry is the way on: Stop would leave the attempt open (0275).
      onStop={run.canStop ? run.stop : undefined}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={() => setOpen((o) => !o)}
    />
  )

  const inspector = (
    <PublishRunInspector
      seedLocalId={seedLocalId}
      run={run}
      kicker={kicker}
      title={title}
      onClose={() => setOpen(false)}
      className={preferSheet ? 'w-full border-0 shadow-none' : undefined}
    />
  )

  if (preferSheet) {
    return (
      <div className="inline-flex">
        {chip}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" showCloseButton={false} className="max-h-[85vh] overflow-y-auto p-0">
            <SheetTitle className="sr-only">Run</SheetTitle>
            {inspector}
          </SheetContent>
        </Sheet>
      </div>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <span className="inline-flex">{chip}</span>
      </PopoverAnchor>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-auto border-0 bg-transparent p-0 shadow-none"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {inspector}
      </PopoverContent>
    </Popover>
  )
}

export default PublishRunControl
