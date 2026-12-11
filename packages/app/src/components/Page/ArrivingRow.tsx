import type { CSSProperties, FC, ReactNode } from 'react'
import { useLayoutEffect, useRef, useState } from 'react'
import { motionMs } from '~/helpers/motion'

type ArrivingRowProps = {
  /** From `useListMotion`'s `arrivals`: this row's fade delay in ms, or undefined when it isn't arriving. */
  delayMs: number | undefined
  /** From `useListMotion`'s `leaving`: the row has gone from the list and is on its way out. */
  leaving?: boolean
  /** Called once the row has faded and its gap has closed, so the list can drop it. */
  onLeft?: () => void
  children: ReactNode
}

type Phase = 'still' | 'wait' | 'go' | 'leave'

// How long a new row may wait shut for its own data before it simply appears.
const WAIT_FOR_CONTENT_MS = 2000

/**
 * Wraps one list row so it can arrive and leave (0166, 0168). Arriving, the slot opens, pushing the
 * rows below down, then the row fades in. Leaving is the reverse: the row fades, then its slot
 * closes, a little faster. The wrapper is always rendered, arriving or not, so a row never remounts
 * when its neighbours change.
 *
 * A row that renders nothing until its own data loads waits shut until its content has a height.
 * List rows draw from the list's item (`useListRowItem`), so theirs open at once. A row above the viewport doesn't animate either way (M7).
 */
const ArrivingRow: FC<ArrivingRowProps> = ({ delayMs, leaving = false, onLeft, children }) => {
  const slotRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('still')

  useLayoutEffect(() => {
    if (!leaving) return
    const slot = slotRef.current
    if (!slot || slot.getBoundingClientRect().bottom < 0) {
      onLeft?.()
      return
    }
    setPhase('leave')
    // A timer rather than `animationend`: under reduced motion the exit tokens are 0 and no
    // animation runs at all.
    const timer = window.setTimeout(
      () => onLeft?.(),
      motionMs('--motion-exit-fade') + motionMs('--motion-exit'),
    )
    return () => window.clearTimeout(timer)
    // `onLeft` is a new closure each render; only the start of leaving matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving])

  useLayoutEffect(() => {
    if (leaving) return
    const slot = slotRef.current
    const content = contentRef.current
    if (delayMs === undefined || !slot || !content) {
      setPhase('still')
      return
    }
    if (slot.getBoundingClientRect().bottom < 0) {
      setPhase('still')
      return
    }
    if (content.offsetHeight > 0) {
      setPhase('go')
      return
    }
    setPhase('wait')
    const observer = new ResizeObserver(() => {
      if (content.offsetHeight > 0) {
        observer.disconnect()
        setPhase('go')
      }
    })
    observer.observe(content)
    const giveUp = window.setTimeout(() => {
      observer.disconnect()
      setPhase('still')
    }, WAIT_FOR_CONTENT_MS)
    return () => {
      observer.disconnect()
      window.clearTimeout(giveUp)
    }
  }, [delayMs, leaving])

  const className =
    phase === 'leave'
      ? 'imprint-leave'
      : phase === 'go'
        ? 'imprint-arrive'
        : phase === 'wait'
          ? 'imprint-arrive-wait'
          : undefined
  const style =
    phase === 'go' ? ({ '--arrive-delay': `${delayMs ?? 0}ms` } as CSSProperties) : undefined

  return (
    <div ref={slotRef} className={className} style={style} inert={leaving} aria-hidden={leaving || undefined}>
      <div>
        <div ref={contentRef}>{children}</div>
      </div>
    </div>
  )
}

export default ArrivingRow
