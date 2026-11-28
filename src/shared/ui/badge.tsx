import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * v2 Badge – leise. Neutral als Standard; Status-Varianten mit Punkt.
 * Sparsam einsetzen: Status lieber als <StatusDot>, Badges nur für Etiketten.
 */
const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-md border border-transparent px-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-muted text-foreground [a]:hover:bg-accent",
        secondary: "bg-muted text-muted-foreground [a]:hover:text-foreground",
        outline: "border-border text-foreground [a]:hover:bg-muted",
        brand: "bg-brand-50 text-brand dark:bg-brand/15 dark:text-brand-300",
        ghost: "text-muted-foreground hover:bg-muted",
        link: "text-foreground underline-offset-4 hover:underline",
        destructive: "bg-muted text-foreground before:size-1.5 before:rounded-full before:bg-danger",
        danger: "bg-muted text-foreground before:size-1.5 before:rounded-full before:bg-danger",
        warning: "bg-muted text-foreground before:size-1.5 before:rounded-full before:bg-warning",
        success: "bg-muted text-foreground before:size-1.5 before:rounded-full before:bg-success",
        neutral: "bg-muted text-foreground before:size-1.5 before:rounded-full before:bg-muted-foreground/60",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
