import { cn } from "cn"

/** v2 Skeleton – ruhiger Puls auf gedämpfter Fläche (bei reduzierter Bewegung statisch). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-foreground/[0.06] [animation-duration:1.6s] dark:bg-foreground/10", className)}
      {...props}
    />
  )
}

export { Skeleton }
