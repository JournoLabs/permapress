import type { ButtonHTMLAttributes, FC, ReactNode } from 'react'
import { cn } from '~/lib/utils'
import { buttonVariants } from '~/components/ui/button'
import Seal from '~/components/imprint/Seal'

export type StateTagKind = 'published' | 'draft' | 'live'

type TagProps = {
  kind: StateTagKind
  className?: string
  children?: ReactNode
}

/** Published and Live use ink on seal-soft (0018, 0160). Draft uses rule / ink-2. */
export const StateTag: FC<TagProps> = ({ kind, className, children }) => {
  const label =
    children ??
    (kind === 'published' ? 'Published' : kind === 'live' ? 'Live' : 'Draft')

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11.5px] font-semibold',
        kind === 'draft' && 'bg-rule text-ink-2',
        (kind === 'published' || kind === 'live') && 'bg-seal-soft text-ink',
        className,
      )}
    >
      {kind === 'live' && <Seal size={15} />}
      {label}
    </span>
  )
}

type FactProps = {
  className?: string
  children: ReactNode
}

export const StateFact: FC<FactProps> = ({ className, children }) => (
  <span className={cn('text-[12.5px] font-medium text-ink-3', className)}>{children}</span>
)

type ActionProps = ButtonHTMLAttributes<HTMLButtonElement>

export const StateAction: FC<ActionProps> = ({ className, children, ...props }) => (
  <button
    type="button"
    className={cn(buttonVariants({ variant: 'outline', size: 'chip' }), className)}
    {...props}
  >
    {children}
  </button>
)

type StateProps = {
  className?: string
  children: ReactNode
}

/** RHS cell: fact or action — never both as a badge+button pair (0013). */
const State: FC<StateProps> = ({ className, children }) => (
  <div className={cn('flex items-center gap-2.5', className)}>{children}</div>
)

export default State
