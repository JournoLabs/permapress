import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "~/lib/utils"

// Every button is a pill: pills are pressed (principle 04). `verb` is a page's action and `chip` the
// small outline pill in a row or a bar.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-press text-white hover:bg-press-2 [a]:hover:bg-press-2",
        outline:
          "border-line bg-paper text-ink hover:bg-wash aria-expanded:bg-wash",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        // The one filled red surface: the confirm of an act that can't be walked back (0032).
        destructive:
          "bg-danger text-white hover:bg-danger/90",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        sm: "h-7 gap-1 px-2.5 text-[0.8rem] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        verb: "h-8 gap-1.5 px-4.5 text-[13.5px] font-bold",
        chip: "h-auto gap-1.5 px-3 py-[5px] text-[12.5px] font-semibold [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-8",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

/**
 * The quiet underlined action beside a fact (*Add a name*, *Show all*, *Remove*). Takes its size
 * from the line it sits in.
 */
const underlineActionClass =
  "border-0 bg-transparent p-0 font-semibold text-ink-2 underline decoration-field underline-offset-[3px] hover:text-ink hover:decoration-ink disabled:cursor-default disabled:text-ink-3 disabled:no-underline"

/**
 * The bold ink verb (*Open*, *Undo*, *Not now*): underlined in the line colour until hover, with
 * the ink focus ring (0100). Size, spacing and disabled states compose on with `cn`.
 */
const inkVerbClass =
  'cursor-pointer font-bold text-ink underline decoration-line underline-offset-[3px] hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

export { Button, buttonVariants, inkVerbClass, underlineActionClass }
