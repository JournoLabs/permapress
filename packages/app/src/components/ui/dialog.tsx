import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'

import { cn } from '~/lib/utils'

const Dialog = DialogPrimitive.Root

const DialogClose = DialogPrimitive.Close

interface DialogContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /**
   * `confirm` is the paper box a confirmation sits in: a hairline, no radius, no shadow. `bare`
   * only centres the content, for a modal that draws its own box (Start, 0191).
   */
  box?: 'confirm' | 'bare'
}

/** A modal over an ink scrim. The guests (sample, preview) are full-viewport and stay separate. */
const DialogContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, DialogContentProps>(
  ({ box = 'confirm', className, children, ...props }, ref) => (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/25" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',
          box === 'confirm' && 'w-[min(28rem,calc(100vw-2rem))] border border-rule bg-paper p-6',
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  ),
)
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-[17px] font-bold tracking-tight text-ink', className)}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = DialogPrimitive.Description

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle }
