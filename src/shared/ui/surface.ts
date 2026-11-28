/**
 * v2 Oberflächen – einzige Stelle mit Schatten: schwebende Ebenen
 * (Popover, Dropdown, Select, Dialog, Sheet, Toast).
 */
export const floatingShadow =
  "shadow-[0_1px_2px_rgba(0,0,0,.06),0_8px_24px_rgba(0,0,0,.08)] dark:shadow-[0_1px_2px_rgba(0,0,0,.4),0_8px_24px_rgba(0,0,0,.4)]"

/** Popover/Dropdown/Select: 8px Radius, Hairline, schwebender Schatten, 150ms Ein-/Ausblenden. */
export const floatingSurface =
  "rounded-lg border border-border bg-popover text-popover-foreground " +
  floatingShadow +
  " duration-150 ease-[cubic-bezier(0.2,0,0,1)] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.98] data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-[0.98] data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1"

/** Menüeintrag (Dropdown/Select): 32px, 6px Radius (innerhalb 8px-Fläche → 4px wirkt ruhiger), ruhiger Hover. */
export const menuItem =
  "relative flex min-h-8 cursor-default items-center gap-2 rounded-[5px] px-2 text-sm outline-hidden select-none focus:bg-muted focus:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:stroke-[1.75] [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground"
