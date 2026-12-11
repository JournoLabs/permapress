import type { FC } from 'react'
import { cn } from '../cn'

type Props = {
  size?: number
  label?: string
  className?: string
}

/** Octagon + recessed paper dot. Only --seal. Never below 15px. */
const Seal: FC<Props> = ({
  size = 15,
  label = 'Attested on network',
  className,
}) => {
  const s = Math.max(size, 15)
  const dot = s * 0.22
  return (
    <span
      className={cn(
        'imprint-seal inline-flex shrink-0 items-center justify-center text-[color:var(--seal)]',
        className,
      )}
      style={{ width: s, height: s }}
      aria-label={label}
      role="img"
    >
      <svg
        className="block"
        width={s}
        height={s}
        viewBox="0 0 15 15"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <path
          d="M7.5 1L13.5 4.2V10.8L7.5 14L1.5 10.8V4.2L7.5 1Z"
          fill="currentColor"
        />
        <circle cx="7.5" cy="7.5" r={dot / 2} fill="var(--paper)" />
      </svg>
    </span>
  )
}

export default Seal
