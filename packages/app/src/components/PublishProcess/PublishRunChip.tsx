import type { ButtonHTMLAttributes, FC, MouseEvent } from 'react'
import { cn } from '~/lib/utils'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  label: string
  live?: boolean
  /** Quiet stop control on the chip (decision 0077). */
  onStop?: () => void
}

const PublishRunChip: FC<Props> = ({
  label,
  live = true,
  onStop,
  className,
  onClick,
  ...props
}) => {
  const handleStop = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    onStop?.()
  }

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-paper py-1 pl-3 pr-1.5 text-[12.5px] font-semibold text-ink',
        className,
      )}
    >
      <button
        type="button"
        className={cn(
          'inline-flex items-center gap-2 rounded-full py-0.5 text-[12.5px] font-semibold text-ink',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        )}
        onClick={onClick}
        aria-live="polite"
        {...props}
      >
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full bg-ink',
            live && 'animate-pulse motion-reduce:animate-none',
          )}
          aria-hidden
        />
        <span>{label}</span>
      </button>
      {onStop && (
        <button
          type="button"
          className="flex size-5.5 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-wash hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          aria-label="Stop"
          title="Stop"
          onClick={handleStop}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <rect x="6" y="6" width="12" height="12" rx="1.5" />
          </svg>
        </button>
      )}
    </div>
  )
}

export default PublishRunChip
