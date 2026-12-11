import type { FC, ReactNode } from 'react'
import { cn } from '~/lib/utils'

type Props = {
  children: ReactNode
  /** An action or fact at the end of the rule. */
  aside?: ReactNode
  /**
   * `tool` is the authoring app's label: 13px bold ink (0169). `caps` is the small uppercase label
   * Start and the public portfolio page use.
   */
  tone?: 'tool' | 'caps'
  className?: string
}

/** A section on a page: a label with a rule through it (principle 07). */
const SectionLabel: FC<Props> = ({ children, aside, tone = 'tool', className }) => (
  <div className={cn('mb-3.5 flex items-center gap-3', className)}>
    <h3
      className={cn(
        'm-0',
        tone === 'tool'
          ? 'text-[13px] font-bold tracking-tight text-ink'
          : 'whitespace-nowrap text-[12px] font-bold uppercase tracking-[0.06em] text-ink-2',
      )}
    >
      {children}
    </h3>
    <i className="h-px flex-1 bg-rule" aria-hidden />
    {aside}
  </div>
)

export default SectionLabel
