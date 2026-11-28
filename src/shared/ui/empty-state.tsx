import * as React from "react"
import { cn } from "cn"

/**
 * Leerzustand: eine Zeile Titel, ein Satz Erklärung, höchstens eine Aktion.
 * Optional ein ruhiges lucide-Icon (klein, grau).
 */
function EmptyState({
  title,
  description,
  action,
  icon,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <div data-slot="empty-state" className={cn("flex flex-col items-center px-6 py-14 text-center", className)} {...props}>
      {icon && (
        <div className="mb-4 grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-5 [&_svg]:stroke-[1.5]">
          {icon}
        </div>
      )}
      <p className="text-base font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-[42ch] text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export { EmptyState }
