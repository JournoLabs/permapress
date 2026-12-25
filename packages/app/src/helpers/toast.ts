import { createElement } from 'react'
import { toast } from 'sonner'

// Timings from 0159. Hover and focus pause them (sonner's own behaviour).
const OUTCOME_MS = 4000
const UNDO_AFTER_MS = 6000

/** Commits the open Undo window. Whatever replaces its toast commits it (0159). */
let openWindow: (() => void) | null = null

/**
 * One toast at a time: a new one replaces the old (0159). The Toaster only shows one, but sonner
 * keeps the others queued underneath, and they would come back when the front one goes.
 */
function show(text: string, options: Parameters<typeof toast>[1]): string | number {
  openWindow?.()
  toast.dismiss()
  return toast(text, options)
}

/** The outcome of an act the author just took: *Link copied.* Gone after 4 s. */
export function outcomeToast(text: string): void {
  show(text, { duration: OUTCOME_MS })
}

/** The Undo-after-the-fact toast on screen. Replacing it ends its Undo. */
let undoShowing: object | null = null
const NOTICE_RETRY_MS = 500

/**
 * An outcome that lands on its own time, such as when Add work finishes reading a link. It waits
 * while a toast offers Undo, since replacing that toast would take the Undo away.
 */
export function noticeToast(text: string): void {
  if (openWindow || undoShowing) {
    setTimeout(() => noticeToast(text), NOTICE_RETRY_MS)
    return
  }
  outcomeToast(text)
}

/**
 * A failure of an act just taken, when the page has nowhere truer to say it. A sentence starting
 * *Couldn’t*, ideally ending with what didn’t change. Stays until dismissed.
 */
export function failureToast(text: string): void {
  const id = show(text, {
    duration: Infinity,
    action: { label: 'Dismiss', onClick: () => toast.dismiss(id) },
  })
}

/**
 * Runs an act the author just took. If it fails, logs the error under `label` and shows `failure`
 * as a failure toast; resolves undefined then, else with the act's result.
 */
export async function attempt<T>(label: string, failure: string, act: () => Promise<T>): Promise<T | undefined> {
  try {
    return await act()
  } catch (err) {
    console.warn(`${label} failed`, err)
    failureToast(failure)
    return undefined
  }
}

/**
 * Undo after the fact (0159): the act was local and has already happened; Undo reverses it.
 * 6 s, no draining rule. A delayed commit, where nothing is sent until the window closes, is a
 * different toast and isn't built yet.
 */
export function undoAfterToast({
  text,
  undo,
  undoFailed,
  kept,
}: {
  text: string
  undo: () => Promise<void>
  /** What to say if Undo itself fails. */
  undoFailed: string
  /** Runs once when the toast closes without Undo. */
  kept?: () => void
}): void {
  let settled = false
  const window = {}
  const close = () => {
    settled = true
    if (undoShowing === window) undoShowing = null
  }
  const settle = () => {
    if (settled) return
    close()
    kept?.()
  }
  show(text, {
    duration: UNDO_AFTER_MS,
    onAutoClose: settle,
    onDismiss: settle,
    action: {
      label: 'Undo',
      onClick: () => {
        close()
        undo().catch((err) => {
          console.warn('Undo failed', err)
          failureToast(undoFailed)
        })
      },
    },
  })
  undoShowing = window
}

const DELAYED_COMMIT_MS = 4000

/** A later act's window is open: an earlier commit's outcome must wait out of its way. */
export function delayedCommitOpen(): boolean {
  return openWindow !== null
}

/**
 * A delayed commit (0137, 0158, 0184): nothing is sent until the window closes, and Undo means it
 * never happens. Four seconds, paused while the pointer is on the toast. `commit` runs once, when
 * the time is up or the toast is dismissed or replaced. Closing the tab sends nothing.
 */
export function delayedCommitToast({
  text,
  commit,
  undone,
}: {
  text: string
  commit: () => Promise<void>
  /** Put the page back as it was before the act. */
  undone: () => void
}): void {
  let settled = false
  const send = () => {
    if (settled) return
    settled = true
    openWindow = null
    commit().catch((err) => {
      console.warn('Delayed commit failed', err)
      failureToast(err instanceof Error ? err.message : 'Couldn’t save that. Nothing changed.')
    })
  }
  show(text, {
    duration: DELAYED_COMMIT_MS,
    description: createElement('span', {
      className: 'imprint-toast-drain',
      style: { animationDuration: `${DELAYED_COMMIT_MS}ms` },
      'aria-hidden': true,
    }),
    onAutoClose: send,
    onDismiss: send,
    action: {
      label: 'Undo',
      onClick: () => {
        settled = true
        openWindow = null
        undone()
      },
    },
  })
  openWindow = send
}
