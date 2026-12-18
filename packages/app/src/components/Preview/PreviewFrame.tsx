import { useEffect, useRef, useState, type FC, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { HOST_BODY_CLASS } from '@permapress/reader-ui'
import hostCss from '@permapress/reader-ui/host.css?inline'

type Props = {
  title: string
  /** A link or button in the page was pressed; nothing navigates (0179). */
  onInertClick: () => void
  /** Keys pressed inside the frame, so the guest's shortcuts still work after a click in it. */
  onKeyDown: (e: KeyboardEvent) => void
  children: ReactNode
  className?: string
}

/**
 * An iframe the page is portalled into, so the host's media queries answer to the frame's width
 * rather than the window's. It carries the host's sheet and body and nothing of the app's: what
 * `apps/reader` serves is `@permapress/reader-ui/host.css` around the same components (0188).
 */
const PreviewFrame: FC<Props> = ({ title, onInertClick, onKeyDown, children, className }) => {
  const ref = useRef<HTMLIFrameElement>(null)
  const [mount, setMount] = useState<HTMLElement | null>(null)
  const [sheet, setSheet] = useState<HTMLStyleElement | null>(null)
  const handlers = useRef({ onInertClick, onKeyDown })
  handlers.current = { onInertClick, onKeyDown }

  useEffect(() => {
    const doc = ref.current?.contentDocument
    if (!doc) return
    doc.open()
    doc.write(
      '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>',
    )
    doc.close()
    const style = doc.createElement('style')
    doc.head.appendChild(style)
    doc.body.className = HOST_BODY_CLASS

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null
      const control = target?.closest('a, button')
      if (!control) return
      e.preventDefault()
      // A portfolio's section links scroll the page they are in (0200); the component does it.
      if (control.hasAttribute('data-preview-live')) return
      handlers.current.onInertClick()
    }
    const onKey = (e: KeyboardEvent) => handlers.current.onKeyDown(e)
    doc.addEventListener('click', onClick, true)
    doc.addEventListener('keydown', onKey)
    setSheet(style)
    setMount(doc.body)
    return () => {
      doc.removeEventListener('click', onClick, true)
      doc.removeEventListener('keydown', onKey)
      setSheet(null)
      setMount(null)
    }
  }, [])

  // A hot update to host.css arrives as a new string; the frame follows it.
  useEffect(() => {
    if (sheet) sheet.textContent = hostCss
  }, [sheet])

  return (
    <>
      <iframe ref={ref} title={title} className={className} />
      {mount ? createPortal(children, mount) : null}
    </>
  )
}

export default PreviewFrame
