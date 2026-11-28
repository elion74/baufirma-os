"use client";

import dynamic from "next/dynamic";
import type { OpportunityMapProps } from "../map/types";
import { cn } from "@/shared/lib/utils";

/** Ruhiger Platzhalter (auch Ladezustand der Karte). */
export function MapPlaceholder({ label, sub, className }: { label: string; sub?: string; className?: string }) {
  return (
    <div
      className={cn("bg-muted relative grid h-full min-h-[320px] place-items-center", className)}
      aria-busy="true"
      aria-live="polite"
    >
      <div className="text-center">
        <span className="bg-brand/70 mx-auto block size-2.5 animate-pulse rounded-full" aria-hidden="true" />
        <p className="text-foreground mt-3 text-sm font-medium">{label}</p>
        {sub && <p className="text-muted-foreground mt-1 max-w-[18rem] text-[0.8125rem]">{sub}</p>}
      </div>
    </div>
  );
}

const OpportunityMap = dynamic(() => import("@/modules/opportunities/client/map"), {
  ssr: false,
  loading: () => <MapPlaceholder label="Karte wird geladen" />,
});

export function MapSlot(props: OpportunityMapProps) {
  return <OpportunityMap {...props} />;
}
