"use client"

import * as React from "react"
import { cn } from "cn"

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)"

/** true, wenn das System reduzierte Bewegung wünscht (SSR: false). */
function useReducedMotion() {
  return React.useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(REDUCED_QUERY)
      mq.addEventListener("change", cb)
      return () => mq.removeEventListener("change", cb)
    },
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false
  )
}

/** Zählt beim ersten Erscheinen in `duration` ms von 0 auf `value`; spätere Änderungen springen direkt. */
function useCountUp(value: number, enabled: boolean, duration = 600) {
  const [progress, setProgress] = React.useState(enabled ? 0 : 1)
  const done = React.useRef(!enabled)

  React.useEffect(() => {
    if (!enabled || done.current) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      setProgress(t)
      if (t < 1) raf = requestAnimationFrame(tick)
      else done.current = true
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [enabled, duration])

  return enabled && progress < 1 ? value * easeOut(progress) : value
}

const deNumber = (digits: number) =>
  new Intl.NumberFormat("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits })

/**
 * Kennzahl: große Zahl (32–40px, tabular) mit 13px Beschriftung darunter.
 * Höchstens 3–4 pro Reihe, keine Icon-Kacheln.
 */
function Kpi({
  value,
  label,
  unit,
  hint,
  digits = 0,
  format,
  countUp = true,
  size = "default",
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  /** Zahl (zählt hoch) oder fertiger Text; leer/null wird als „–“ angezeigt. */
  value: number | string | null | undefined
  label: React.ReactNode
  /** Einheit hinter der Zahl, kleiner und grau (z. B. „Mio. €“, „%“). */
  unit?: React.ReactNode
  /** Zusatzzeile unter dem Label. */
  hint?: React.ReactNode
  digits?: number
  format?: (n: number) => string
  countUp?: boolean
  size?: "sm" | "default" | "lg"
}) {
  const reduced = useReducedMotion()
  const numeric = typeof value === "number" && Number.isFinite(value)
  const shown = useCountUp(numeric ? value : 0, numeric && countUp && !reduced)
  const fmt = format ?? ((n: number) => deNumber(digits).format(n))
  const text = numeric ? fmt(shown) : value == null || value === "" ? "–" : String(value)

  return (
    <div data-slot="kpi" className={cn("min-w-0", className)} {...props}>
      <div
        className={cn(
          "flex items-baseline gap-1 leading-none font-semibold tracking-[-0.02em] text-foreground tabular-nums",
          size === "sm" && "text-2xl",
          size === "default" && "text-[2rem] lg:text-[2.25rem]",
          size === "lg" && "text-[2.5rem] lg:text-[3rem]"
        )}
      >
        <span aria-hidden={numeric || undefined}>{text}</span>
        {numeric && <span className="sr-only">{fmt(value)}</span>}
        {unit && <span className="text-[0.45em] font-medium tracking-normal text-muted-foreground">{unit}</span>}
      </div>
      <p className="mt-2 text-[0.8125rem] leading-snug text-muted-foreground">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground/80">{hint}</p>}
    </div>
  )
}

export { Kpi, useReducedMotion, useCountUp }
