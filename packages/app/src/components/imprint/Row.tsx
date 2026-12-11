import type { FC, HTMLAttributes, ReactNode } from 'react'
import { cn } from '~/lib/utils'

type RowProps = {
  className?: string
  children: ReactNode
  onClick?: () => void
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onClick' | 'className'>

const RowRoot: FC<RowProps> = ({ className, children, onClick, ...props }) => {
  const classes = cn(
    'group flex w-full min-h-row items-center gap-[13px] border-b border-rule px-5 py-[11px] text-left transition-colors hover:bg-wash last:border-b-0',
    onClick && 'cursor-pointer',
    className,
  )

  return (
    <div
      className={classes}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      role={onClick ? 'link' : undefined}
      tabIndex={onClick ? 0 : undefined}
      {...props}
    >
      {children}
    </div>
  )
}

const RowMark: FC<{ className?: string; children: ReactNode }> = ({ className, children }) => (
  <div className={cn('size-slot shrink-0', className)}>{children}</div>
)

const RowBody: FC<{
  className?: string
  title: ReactNode
  meta?: ReactNode
  titleClassName?: string
}> = ({ className, title, meta, titleClassName }) => (
  <div className={cn('min-w-0 flex-1', className)}>
    <div
      className={cn(
        'imprint-chrome truncate font-bold tracking-[-0.008em] text-ink',
        titleClassName,
      )}
    >
      {title}
    </div>
    {meta != null && (
      <div className="mt-[3px] flex flex-wrap items-center gap-[7px] text-[12.5px] text-ink-3">
        {meta}
      </div>
    )}
  </div>
)

const RowState: FC<{ className?: string; children: ReactNode }> = ({ className, children }) => (
  <div className={cn('ml-auto flex shrink-0 items-center gap-2.5', className)}>{children}</div>
)

const RowMenu: FC<{ className?: string; children: ReactNode }> = ({ className, children }) => (
  <div
    className={cn(
      'flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100',
      className,
    )}
  >
    {children}
  </div>
)

const Row = Object.assign(RowRoot, {
  Mark: RowMark,
  Body: RowBody,
  State: RowState,
  Menu: RowMenu,
})

export default Row
