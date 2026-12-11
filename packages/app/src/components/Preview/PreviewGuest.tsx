import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type FC,
  type ReactNode,
} from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, Monitor, Smartphone, Tablet } from 'lucide-react'
import { outcomeToast } from '~/helpers/toast'
import PreviewFrame from '~/components/Preview/PreviewFrame'
import { cn } from '~/lib/utils'

type Size = 'desktop' | 'tablet' | 'phone'

const SIZES: Record<Size, { label: string; width: number | null; height: number | null; key: string }> = {
  desktop: { label: 'Desktop', width: null, height: null, key: '1' },
  tablet: { label: 'Tablet', width: 768, height: 1024, key: '2' },
  phone: { label: 'Phone', width: 390, height: 844, key: '3' },
}
const ICONS: Record<Size, typeof Monitor> = { desktop: Monitor, tablet: Tablet, phone: Smartphone }
const ORDER: Size[] = ['desktop', 'tablet', 'phone']

/** The last size is remembered per device (0179). */
const SIZE_KEY = 'permapress:preview-size'

function readSize(): Size {
  try {
    const saved = localStorage.getItem(SIZE_KEY)
    if (saved === 'desktop' || saved === 'tablet' || saved === 'phone') return saved
  } catch {
    /* storage unavailable */
  }
  return 'desktop'
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The bar's back control names where it returns to: *Editor* on a post, *Edit* on manage. */
  backLabel: string
  title: string
  /** One fact about what is shown (0179). */
  fact: ReactNode
  /** One more fact, only when the page would surprise the author (0188). */
  note?: string
  /** Publish with its estimate, the run chip, or *View page ↗*. */
  action?: ReactNode
  frameTitle: string
  children: ReactNode
}

type Frame = { width: number; height: number; top: number; scale: number }

const PreviewStatusContext = createContext<(message: string | null) => void>(() => {})

/**
 * The page in the frame says what it is still waiting for, or what it could not get; the bar
 * prints it where the note goes (0164). `null` clears it.
 */
export function useSetPreviewStatus(): (message: string | null) => void {
  return useContext(PreviewStatusContext)
}

/**
 * Preview is a full-viewport guest, not a modal: no scrim, a 56px bar, and the host page in a real
 * iframe at Desktop, Tablet 768 or Phone 390 (0179, 0188). The selected size is ink, never seal
 * and never press.
 */
const PreviewGuest: FC<Props> = ({
  open,
  onOpenChange,
  backLabel,
  title,
  fact,
  note,
  action,
  frameTitle,
  children,
}) => {
  const [size, setSizeState] = useState<Size>(readSize)
  // A callback ref: Radix mounts the content after this component's effects first run.
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  // Opening lands the frame where it belongs; only a change of size moves it (0179).
  const [animate, setAnimate] = useState(false)

  const setSize = useCallback((next: Size) => {
    setAnimate(true)
    setSizeState(next)
    try {
      localStorage.setItem(SIZE_KEY, next)
    } catch {
      /* storage unavailable */
    }
  }, [])

  const measure = useCallback(() => {
    if (!stage) return
    const sw = stage.clientWidth
    const sh = stage.clientHeight
    const spec = SIZES[size]
    if (!spec.width || !spec.height) {
      setFrame({ width: sw, height: sh, top: 0, scale: 1 })
      return
    }
    const pad = 24
    const caption = 34
    const scale = Math.min(1, (sw - pad * 2) / spec.width)
    const height = Math.min(spec.height, Math.max(320, Math.round((sh - pad - caption) / scale)))
    setFrame({ width: spec.width, height, top: pad, scale })
  }, [stage, size])

  useEffect(() => {
    if (!open) setAnimate(false)
  }, [open])

  useEffect(() => {
    if (!stage) return
    measure()
    const observer = new ResizeObserver(() => measure())
    observer.observe(stage)
    return () => observer.disconnect()
  }, [stage, measure])

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"]')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        onOpenChange(false)
        return
      }
      const match = ORDER.find((s) => SIZES[s].key === e.key)
      if (match) {
        e.preventDefault()
        setSize(match)
      }
    },
    [onOpenChange, setSize],
  )

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return // Radix closes the dialog.
      onKeyDown(e)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onKeyDown])

  const onInertClick = useCallback(() => {
    outcomeToast('Links do not open from a preview.')
  }, [])

  const spec = SIZES[size]
  const framed = spec.width != null

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col bg-wash"
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            const current = document.querySelector<HTMLButtonElement>('[data-preview-size][aria-pressed="true"]')
            current?.focus()
          }}
        >
          <div className="grid h-14 shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2.5 border-b border-rule bg-paper px-3 md:grid-cols-[1fr_auto_1fr] md:gap-4 md:px-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <Dialog.Close
                className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                aria-label={`Back to ${backLabel.toLowerCase()} (Escape)`}
              >
                <ChevronLeft className="size-4" aria-hidden />
                {backLabel}
              </Dialog.Close>
              <span className="hidden h-6 w-px shrink-0 bg-rule md:block" aria-hidden />
              <div className="hidden min-w-0 flex-col leading-[1.3] md:flex">
                <Dialog.Title className="m-0 truncate text-[13px] font-bold text-ink">{title}</Dialog.Title>
                <span className="truncate text-[12px] text-ink-3">{fact}</span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Screen size"
              className="inline-flex justify-self-center rounded-full border border-rule bg-paper p-[3px]"
            >
              {ORDER.map((s) => {
                const Icon = ICONS[s]
                const pressed = s === size
                return (
                  <button
                    key={s}
                    type="button"
                    data-preview-size={s}
                    aria-pressed={pressed}
                    aria-label={SIZES[s].label}
                    title={`${SIZES[s].label} (${SIZES[s].key})`}
                    onClick={() => setSize(s)}
                    className={cn(
                      'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold md:px-3',
                      'focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                      pressed ? 'bg-ink text-white' : 'text-ink-3 hover:text-ink',
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    <span className="hidden md:inline">{SIZES[s].label}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex min-w-0 items-center justify-end gap-3.5">
              {status ? (
                <span
                  role="status"
                  aria-live="polite"
                  className="hidden min-w-0 items-center gap-2 truncate text-[12px] text-ink-3 lg:inline-flex"
                >
                  {status.endsWith('…') ? (
                    <span
                      className="size-3.5 shrink-0 rounded-full border-2 border-rule border-t-ink motion-safe:animate-spin"
                      aria-hidden
                    />
                  ) : null}
                  {status}
                </span>
              ) : note ? (
                <span className="hidden min-w-0 truncate text-[12px] text-ink-3 lg:inline">{note}</span>
              ) : null}
              {action}
            </div>
          </div>

          <div ref={setStage} className="relative min-h-0 flex-1 overflow-hidden">
            {frame ? (
              <div
                className={cn(
                  'absolute left-1/2 origin-top',
                  animate &&
                    'transition-[width,height,top,transform] duration-[var(--motion-enter)] ease-[var(--motion-enter-ease)]',
                )}
                style={{
                  width: frame.width,
                  height: frame.height,
                  top: frame.top,
                  transform: `translateX(-50%) scale(${frame.scale})`,
                }}
              >
                <PreviewFrame
                  title={frameTitle}
                  onInertClick={onInertClick}
                  onKeyDown={onKeyDown}
                  className={cn('block h-full w-full bg-paper', framed && 'border border-field')}
                >
                  <PreviewStatusContext.Provider value={setStatus}>{children}</PreviewStatusContext.Provider>
                </PreviewFrame>
                {framed ? (
                  <p className="absolute inset-x-0 top-full mt-2.5 whitespace-nowrap text-center text-[12px] text-ink-3">
                    {spec.label} · <span className="font-mono">{spec.width} px</span>
                    {frame.scale < 1 ? ` · shown at ${Math.round(frame.scale * 100)}%` : ''}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default PreviewGuest
