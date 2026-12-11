import { useEffect, useId, useState, type FC, type ReactNode } from 'react'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import { startStore, useStartStore, type FirstTimeNoteKey } from '~/helpers/gettingStarted'
import { inkVerbClass } from '~/components/ui/button'

type Props = {
  noteKey: FirstTimeNoteKey
  /** The moment is here: the consequence the note explains is in front of the author. */
  when: boolean
  /** The note. First sentence bold, at most three. */
  content: ReactNode
  align?: 'start' | 'end'
  /** Anchor is a block (a fact line) rather than a control. */
  block?: boolean
  /** The anchor: the control or fact the note is about. */
  children: (describedBy: string | undefined) => ReactNode
}

/**
 * A first-time note, pinned to a consequence rather than to chrome (0194). The floating layer from
 * 0159: paper, a rule, radius zero, one underlined action. It never takes focus and never blocks
 * the control it describes. Each key shows once per device.
 */
const FirstTimeNote: FC<Props> = ({ noteKey, when, content, align = 'end', block = false, children }) => {
  const store = useStartStore()
  const id = useId()
  const seen = store.notes[noteKey] === true
  // Wait a beat so the note arrives after the page settles, not with it (principle 77).
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!when || seen) {
      setReady(false)
      return
    }
    const t = window.setTimeout(() => setReady(true), 400)
    return () => window.clearTimeout(t)
  }, [when, seen])

  // One note at a time: the Start modal outranks any note.
  const open = when && !seen && ready && !store.modalOpen
  const dismiss = () => startStore.seeNote(noteKey)

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(next) => !next && dismiss()} modal={false}>
      <PopoverPrimitive.Anchor asChild>
        {block ? (
          <div>{children(open ? id : undefined)}</div>
        ) : (
          <span className="inline-flex">{children(open ? id : undefined)}</span>
        )}
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          id={id}
          role="note"
          side="bottom"
          align={align}
          sideOffset={10}
          collisionPadding={16}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          // Clicking elsewhere is not "I read this". Only Got it, Esc or the act itself dismiss it.
          onInteractOutside={(e) => e.preventDefault()}
          className="first-time-note z-40 w-[min(320px,calc(100vw-2rem))] border border-rule bg-paper px-4 pb-3 pt-3.5 text-[13.5px] leading-[1.5] text-ink shadow-[0_8px_24px_rgb(15_20_25/0.06)] outline-none"
        >
          <div className="flex flex-col gap-2 [&_p]:m-0 [&_p+p]:text-[13px] [&_p+p]:text-ink-2">{content}</div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[12px] text-ink-3">First time</span>
            <button
              type="button"
              onClick={dismiss}
              className={inkVerbClass}
            >
              Got it
            </button>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export default FirstTimeNote
