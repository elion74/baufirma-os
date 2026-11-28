import * as React from "react"
import { cn } from "cn"

/** v2 Eingabefeld – 36px (40px mobil für Touch), 6px Radius, Fokus in Akzentfarbe. */
const inputBase =
  "w-full min-w-0 rounded-md border border-input bg-card text-[0.9375rem] text-foreground transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.2,0,0,1)] outline-none placeholder:text-muted-foreground/80 hover:border-[var(--gray-300)] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15 md:text-sm dark:bg-input/30"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        inputBase,
        "h-10 px-3 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground md:h-9",
        className
      )}
      {...props}
    />
  )
}

export { Input, inputBase }
