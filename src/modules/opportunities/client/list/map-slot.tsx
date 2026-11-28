"use client";

import type { OpportunityMapProps } from "../map/types";
import { cn } from "@/shared/lib/utils";

/*
 * ─── TODO(orchestrator, beim Merge von WP3 aktivieren) ───────────────────────
 * Die Karte (WP3) liegt nach dem Merge unter src/modules/opportunities/client/map/index.tsx.
 * Dann diese Zeilen einkommentieren und den Platzhalter in <MapSlot> durch <OpportunityMap {...props} /> ersetzen:
 *
 *   import dynamic from "next/dynamic";
 *   const OpportunityMap = dynamic(() => import("@/modules/opportunities/client/map"), {
 *     ssr: false,
 *     loading: () => <MapPlaceholder label="Karte wird geladen" />,
 *   });
 *
 *   export function MapSlot(props: OpportunityMapProps) {
 *     return <OpportunityMap {...props} />;
 *   }
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** Ruhiger Platzhalter im Planraster-Stil (auch als Ladezustand der Karte verwendbar). */
export function MapPlaceholder({ label, sub, className }: { label: string; sub?: string; className?: string }) {
  return (
    <div
      className={cn("bg-plan-grid bg-concrete/40 relative grid h-full min-h-[320px] place-items-center", className)}
      aria-busy="true"
      aria-live="polite"
    >
      {/* Koordinaten-Lineal */}
      <div className="border-rule absolute inset-x-0 top-0 flex h-5 justify-between border-b px-3" aria-hidden="true">
        {["12°00′", "12°15′", "12°30′", "12°45′"].map((x) => (
          <span key={x} className="text-steel/80 font-mono text-[0.625rem] leading-5">
            {x}
          </span>
        ))}
      </div>
      <div className="text-center">
        <svg viewBox="0 0 24 24" className="text-mark-ink mx-auto size-7 animate-pulse" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
        <p className="label-mono text-ink-2 mt-3">{label}</p>
        {sub && <p className="text-steel mt-1 max-w-[16rem] text-xs">{sub}</p>}
      </div>
    </div>
  );
}

export function MapSlot(props: OpportunityMapProps) {
  return (
    <MapPlaceholder
      className={props.className}
      label="Karte wird geladen"
      sub={`${props.matches.length} Ausschreibungen · Standort ${props.company.location.label}`}
    />
  );
}
