import type { FC, HTMLAttributes } from 'react'
import { cn } from '~/lib/utils'

const PageContainer: FC<HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => {
  return (
    <div
      className={cn('relative h-auto min-h-dvh w-full max-w-3xl pb-36', className)}
      {...props}
    >
      {children}
    </div>
  )
}

export default PageContainer
