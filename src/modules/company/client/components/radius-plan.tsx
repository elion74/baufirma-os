import { cn } from "@/shared/lib/utils";
import { RADIUS_MAX } from "../presets";

type Props = {
  radiusKm: number;
  label?: string;
  /** "scan": Analyse läuft – Messkreis wird abgefahren. "done": Standorte verortet. */
  phase?: "idle" | "scan" | "done";
  extraPlaces?: string[];
  className?: string;
};

const SIZE = 320;
const C = SIZE / 2;
const R_MAX = 132; // px für RADIUS_MAX
const REF_RINGS = [50, 100, 150, 200, 250, 300];

/** Lageplan im Vermesser-Stil: Maßstabsgetreue Ringe, Messpunkt im Zentrum, Suchradius in Magenta. */
export function RadiusPlan({ radiusKm, label, phase = "idle", extraPlaces = [], className }: Props) {
  const r = Math.max(3, (Math.min(radiusKm, RADIUS_MAX) / RADIUS_MAX) * R_MAX);
  const ticks = Array.from({ length: 33 }, (_, i) => i * 10);

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={cn("h-auto w-full select-none", className)}
      role="img"
      aria-label={`Lageplan: Suchradius ${radiusKm} Kilometer um ${label || "den Firmensitz"}`}
    >
      {/* Rahmen + Koordinaten-Lineal */}
      <rect x="0.5" y="0.5" width={SIZE - 1} height={SIZE - 1} fill="none" stroke="var(--rule)" />
      {ticks.map((t) => {
        const major = t % 50 === 0;
        return (
          <g key={t} stroke="var(--steel)" strokeWidth="0.75" opacity={major ? 0.9 : 0.45}>
            <line x1={t} y1="0" x2={t} y2={major ? 7 : 4} />
            <line x1={t} y1={SIZE} x2={t} y2={SIZE - (major ? 7 : 4)} />
            <line x1="0" y1={t} x2={major ? 7 : 4} y2={t} />
            <line x1={SIZE} y1={t} x2={SIZE - (major ? 7 : 4)} y2={t} />
          </g>
        );
      })}

      {/* Achsen */}
      <g stroke="var(--rule)" strokeWidth="1">
        <line x1={C} y1="14" x2={C} y2={SIZE - 14} />
        <line x1="14" y1={C} x2={SIZE - 14} y2={C} />
      </g>

      {/* Referenzringe im Maßstab */}
      {REF_RINGS.map((km) => {
        const rr = (km / RADIUS_MAX) * R_MAX;
        return (
          <g key={km}>
            <circle cx={C} cy={C} r={rr} fill="none" stroke="var(--rule)" strokeDasharray={km % 100 === 0 ? undefined : "2 3"} />
            {km % 100 === 0 && (
              <text x={C + 3} y={C - rr - 3} className="fill-steel font-mono" fontSize="8" letterSpacing="0.06em">
                {km}
              </text>
            )}
          </g>
        );
      })}

      {/* Suchradius */}
      <circle
        cx={C}
        cy={C}
        r={r}
        fill="var(--mark)"
        fillOpacity="0.06"
        stroke="var(--mark-ink)"
        strokeWidth="1.5"
        style={{ transition: "r 220ms cubic-bezier(.2,.7,.3,1)" }}
      />
      {phase === "scan" && (
        <circle
          cx={C}
          cy={C}
          r={r + 6}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1"
          strokeDasharray="1 5"
          className="origin-center motion-safe:animate-[spin_9s_linear_infinite]"
          style={{ transformOrigin: `${C}px ${C}px` }}
        />
      )}
      {/* Radius-Bemaßung */}
      <g style={{ transition: "transform 220ms" }}>
        <line x1={C} y1={C} x2={C + r * 0.7071} y2={C + r * 0.7071} stroke="var(--mark-ink)" strokeWidth="1" />
        <circle cx={C + r * 0.7071} cy={C + r * 0.7071} r="2" fill="var(--mark-ink)" />
      </g>
      <g transform={`translate(${C + Math.max(r * 0.7071, 14) + 6} ${C + Math.max(r * 0.7071, 14) + 4})`}>
        <rect x="-2" y="-9" width="52" height="13" fill="var(--paper)" />
        <text className="fill-mark-ink font-mono" fontSize="10" fontWeight="500">
          r = {radiusKm} km
        </text>
      </g>

      {/* weitere Standorte (nach Analyse) */}
      {phase === "done" &&
        extraPlaces.slice(0, 4).map((p, i) => {
          const a = (-60 + i * 95) * (Math.PI / 180);
          const d = Math.min(r * 0.55, 46) + 10;
          const x = C + Math.cos(a) * d;
          const y = C + Math.sin(a) * d;
          return (
            <g key={p} className="motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-50" style={{ animationDelay: `${200 + i * 120}ms`, animationFillMode: "both" }}>
              <rect x={x - 3} y={y - 3} width="6" height="6" fill="var(--ink)" />
              <text x={x + 6} y={y + 3} className="fill-ink-2 font-mono" fontSize="8">
                {p}
              </text>
            </g>
          );
        })}

      {/* Messpunkt Firmensitz */}
      <g transform={`translate(${C - 12} ${C - 12})`} color="var(--mark)">
        <circle cx="12" cy="12" r="7.5" fill="var(--paper)" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </g>
      {label && (
        <g transform={`translate(${C + 14} ${C - 10})`}>
          <rect x="-2" y="-9" width={Math.min(label.length, 22) * 6.2 + 6} height="13" fill="var(--paper)" />
          <text className="fill-ink font-mono" fontSize="10" fontWeight="500">
            {label.length > 22 ? `${label.slice(0, 21)}…` : label}
          </text>
        </g>
      )}

      {/* Nordpfeil + Maßstabsleiste */}
      <g transform={`translate(${SIZE - 28} 26)`} className="fill-ink" stroke="var(--ink)">
        <path d="M0 -10 L5 6 L0 2 L-5 6 Z" strokeWidth="0.5" />
        <text x="-3.5" y="18" fontSize="8" stroke="none" className="font-mono">N</text>
      </g>
      <g transform={`translate(18 ${SIZE - 22})`}>
        <rect x="0" y="0" width={(50 / RADIUS_MAX) * R_MAX} height="3" fill="var(--ink)" />
        <rect x={(50 / RADIUS_MAX) * R_MAX} y="0" width={(50 / RADIUS_MAX) * R_MAX} height="3" fill="none" stroke="var(--ink)" strokeWidth="0.75" />
        <text x="0" y="-4" fontSize="7.5" className="fill-steel font-mono">0</text>
        <text x={(100 / RADIUS_MAX) * R_MAX - 14} y="-4" fontSize="7.5" className="fill-steel font-mono">100 km</text>
      </g>
    </svg>
  );
}
