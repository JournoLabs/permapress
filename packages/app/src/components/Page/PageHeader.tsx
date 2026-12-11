import type { FC, ReactNode } from 'react'
import { cn } from '~/lib/utils'

type PageHeaderProps = {
  title: string
  description: ReactNode
  actions?: ReactNode
  className?: string
}

const PageHeader: FC<PageHeaderProps> = ({ title, description, actions, className }) => {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between', className)}>
      <div className="min-w-0 flex-1">
        <h1 className="imprint-chrome font-bold tracking-[-0.008em] text-ink">{title}</h1>
        {description ? (
          <p className="mt-1.75 max-w-2xl text-sm text-ink-2">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
    </div>
  )
}

export default PageHeader
