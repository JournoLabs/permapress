import { useEffect, useRef, useState } from 'react'
import type { FeedTestRow, FixTarget } from '~/helpers/feedTest'

/**
 * The way from a feed test's answer to the setting that fixes it, and back. The page holds this
 * above its layouts, so it outlives "Checking subscription…", and coming back moves no focus.
 */
export function useTestFix() {
  /** The problem being fixed, and the settings as they were when its step was opened. */
  const [fix, setFix] = useState<{ row: FeedTestRow; target: FixTarget; from: string; token: number } | null>(null)
  const [scrollToPost, setScrollToPost] = useState(0)
  // The buttons that open a fix, go back and test again go away when pressed; the focus moves on.
  const noteRef = useRef<HTMLDivElement>(null)
  const testHeadingRef = useRef<HTMLHeadingElement>(null)
  const [focusOn, setFocusOn] = useState<{ part: 'note' | 'test' } | null>(null)
  useEffect(() => {
    if (focusOn) (focusOn.part === 'note' ? noteRef : testHeadingRef).current?.focus({ preventScroll: true })
  }, [focusOn])

  return {
    fix,
    open: (row: FeedTestRow, target: FixTarget, from: string) =>
      setFix((prev) => ({ row, target, from, token: (prev?.token ?? 0) + 1 })),
    close: () => setFix(null),
    /** Changes each time the post should come into view. */
    scrollToPost,
    showPost: () => setScrollToPost((n) => n + 1),
    noteRef,
    testHeadingRef,
    moveFocus: (part: 'note' | 'test') => setFocusOn({ part }),
  }
}
