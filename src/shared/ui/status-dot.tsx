import * as React from "react"
import { cn } from "cn"

export type StatusTone = "danger" | "warning" | "success" | "neutral" | "brand"

const DOT: Record<StatusTone, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  success: "bg-success",
  neutral: "bg-muted-foreground/50",
  brand: "bg-brand",
}

/**
 * Status als kleiner Punkt plus Text, ohne Rahmenbox (Design System v2, Abschnitt Status).
 * `struck` streicht den Text durch, z. B. bei abgelaufener Frist.
 */
function StatusDot({
  tone = "neutral",
  struck = false,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tone?: StatusTone; struck?: boolean }) {
  return (
    <span
      data-slot="status-dot"
      data-tone={tone}
      className={cn(
        "inline-flex items-center gap-1.5 text-[0.8125rem] leading-none whitespace-nowrap",
        tone === "neutral" ? "text-muted-foreground" : "text-foreground",
        className
      )}
      {...props}
    >
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])} />
      <span className={cn(struck && "text-muted-foreground line-through")}>{children}</span>
    </span>
  )
}

export { StatusDot }
