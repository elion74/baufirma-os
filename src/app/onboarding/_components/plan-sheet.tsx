"use client";

import { RadiusPlan } from "@/modules/company/client/components/radius-plan";
import { cn } from "@/shared/lib/utils";

type Props = {
  name: string;
  location: string;
  radiusKm: number;
  services: string[];
  sheet: number;
  phase?: "idle" | "scan" | "done";
  extraPlaces?: string[];
  statusLabel?: string;
  /** Kleinere Darstellung als Seitenleiste (z. B. bei der Profilprüfung) */
  compact?: boolean;
  className?: string;
};

const today = () =>
  new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Planblatt mit Lageplan und Schriftfeld – füllt sich live mit den Eingaben. */
export function PlanSheet({
  name,
  location,
  radiusKm,
  services,
  sheet,
  phase = "idle",
  extraPlaces,
  statusLabel,
  compact,
  className,
}: Props) {
  return (
    <figure className={cn("border-ink/80 bg-[#fbfaf7] border p-2", className)} aria-label="Planblatt Unternehmensprofil">
      <div className={cn("border-rule bg-plan-grid border", compact ? "p-2" : "p-3 xl:p-5")}>
        <div className={cn("mx-auto", compact ? "max-w-[15rem]" : "max-w-[26rem]")}>
          <RadiusPlan radiusKm={radiusKm} label={location.trim() || "Firmensitz"} phase={phase} extraPlaces={extraPlaces} />
        </div>
      </div>
      <figcaption className="border-ink/80 mt-2 grid grid-cols-6 border text-[0.8125rem]">
        {!compact && (
          <>
            <Cell label="Projekt" className="col-span-4">
              Unternehmensprofil
            </Cell>
            <Cell label="Blatt" className="col-span-2 border-l">
              <span className="tabular">{String(sheet).padStart(2, "0")} / 04</span>
            </Cell>
          </>
        )}
        <Cell label="Unternehmen" className={cn("col-span-6", !compact && "border-t")}>
          <Value v={name} placeholder="Noch nicht angegeben" />
        </Cell>
        <Cell label="Firmensitz" className="col-span-3 border-t">
          <Value v={location} placeholder="—" />
        </Cell>
        <Cell label="Suchradius" className="col-span-3 border-t border-l">
          <span className="tabular">{radiusKm} km</span>
        </Cell>
        {!compact && (
          <Cell label={`Leistungen · ${services.length}`} className="col-span-6 border-t">
            {services.length ? (
              <span className="line-clamp-2">{services.join(" · ")}</span>
            ) : (
              <span className="text-steel">—</span>
            )}
          </Cell>
        )}
        <Cell label="Status" className="col-span-3 border-t">
          <span className="font-mono text-xs uppercase">{statusLabel ?? "Entwurf"}</span>
        </Cell>
        <Cell label="Datum" className="col-span-3 border-t border-l">
          <span className="font-mono text-xs tabular" suppressHydrationWarning>
            {today()}
          </span>
        </Cell>
      </figcaption>
    </figure>
  );
}

function Cell({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border-ink/80 min-w-0 px-2.5 py-1.5", className)}>
      <div className="text-steel font-mono text-[0.625rem] tracking-[0.05em] uppercase">{label}</div>
      <div className="mt-0.5 truncate font-medium">{children}</div>
    </div>
  );
}

function Value({ v, placeholder }: { v: string; placeholder: string }) {
  return v.trim() ? <>{v}</> : <span className="text-steel font-normal">{placeholder}</span>;
}
