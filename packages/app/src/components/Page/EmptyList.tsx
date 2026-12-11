import type { FC, ReactNode } from 'react'

type EmptyListProps = {
  title: string
  lede: ReactNode
  /** Logged-out fact strip — not a control (0079). */
  connectStrip?: string
  error?: string | null
  children: ReactNode
}

/**
 * Empty workspace list: a fact, then unequal actions.
 * Anatomy from 0079 / PostsEmpty — no icon island, no cards.
 */
const EmptyList: FC<EmptyListProps> = ({ title, lede, connectStrip, error, children }) => (
  <div className="px-1 py-7 sm:px-0">
    {connectStrip && (
      <div className="mb-5 border-b border-rule bg-wash px-0 py-2.5 text-[12.5px] leading-snug text-ink-2">
        {connectStrip}
      </div>
    )}
    <h3 className="text-[17px] font-bold tracking-tight text-ink">{title}</h3>
    <p className="mt-2 max-w-[46ch] text-[14.5px] leading-relaxed text-ink-2">{lede}</p>
    {error && (
      <p className="mt-4 text-sm text-danger" role="alert">
        {error}
      </p>
    )}
    <div className="mt-5 flex flex-wrap items-center gap-2.5">{children}</div>
  </div>
)

export default EmptyList
