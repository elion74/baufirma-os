import { cn } from "@/shared/lib/utils";

const ROWS = [
  { score: 87, title: "Ersatzneubau Brücke über den Regen", meta: "Regensburg · 12 km", due: "18 Tage", tone: "ok" },
  { score: 74, title: "Kanalsanierung Ortsdurchfahrt B 16", meta: "Regenstauf · 19 km", due: "6 Tage", tone: "urgent" },
  { score: 61, title: "Lärmschutzwand A 93, Abschnitt Süd", meta: "Kelheim · 27 km", due: "23 Tage", tone: "ok" },
  { score: 48, title: "Generalsanierung Grundschule Nord", meta: "Straubing · 41 km", due: "21 Tage", tone: "ok" },
] as const;

// grobe Bayern-Silhouette (stilisiert)
const BAVARIA =
  "M70 40 L150 22 L205 48 L262 36 L318 70 L352 128 L392 170 L380 222 L340 262 L300 300 L232 318 L170 300 L120 312 L72 288 L46 238 L60 188 L30 140 L52 96 Z";
const POINTS = [
  { x: 262, y: 150, s: 87 },
  { x: 250, y: 130, s: 74 },
  { x: 220, y: 175, s: 61 },
  { x: 300, y: 196, s: 55 },
  { x: 180, y: 120, s: 42 },
  { x: 140, y: 230, s: 38 },
  { x: 312, y: 110, s: 68 },
];

function ScoreRing({ value }: { value: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const strong = value >= 80;
  return (
    <span className="relative grid size-10 shrink-0 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
        {Array.from({ length: 20 }, (_, i) => (
          <line key={i} x1="20" y1="1.5" x2="20" y2="4" stroke="var(--rule)" strokeWidth="1" transform={`rotate(${i * 18} 20 20)`} />
        ))}
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--concrete)" strokeWidth="3" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={strong ? "var(--mark-ink)" : "var(--ink)"}
          strokeWidth="3"
          strokeDasharray={`${(value / 100) * c} ${c}`}
        />
      </svg>
      <span className="font-display relative text-[0.95rem] font-semibold tabular">{value}</span>
    </span>
  );
}

/** Statische Vorschau der Chancen-Ansicht (Ziel des Blueprint-Wipes). */
export function MapPreview({ className }: { className?: string }) {
  return (
    <div className={cn("bg-paper text-ink overflow-hidden rounded-[3px] border border-[#3a3f44]", className)}>
      <div className="border-rule flex items-center justify-between border-b px-4 py-2.5">
        <span className="label-mono">01 Chancen · Ostbayern</span>
        <span className="label-mono text-steel">Beispielansicht</span>
      </div>
      <div className="grid grid-cols-[1.1fr_1fr]">
        <div className="border-rule bg-plan-grid relative border-r">
          <svg viewBox="0 0 420 340" className="h-full w-full">
            <path d={BAVARIA} fill="#ece9e2" stroke="var(--steel)" strokeWidth="1" />
            <circle cx="255" cy="152" r="62" fill="var(--mark)" fillOpacity="0.06" stroke="var(--mark-ink)" strokeDasharray="3 3" />
            {POINTS.map((p, i) => (
              <rect
                key={i}
                x={p.x - 5}
                y={p.y - 5}
                width="10"
                height="10"
                fill={p.s >= 80 ? "var(--mark-ink)" : p.s >= 60 ? "var(--ink)" : "none"}
                stroke={p.s >= 60 ? "none" : "var(--steel)"}
                strokeWidth="1.2"
              />
            ))}
            <g transform="translate(243 140)" color="var(--mark-ink)">
              <circle cx="12" cy="12" r="6" fill="var(--paper)" stroke="currentColor" strokeWidth="1.5" />
              <path d="M12 3v18M3 12h18" stroke="currentColor" strokeWidth="1.5" />
            </g>
            <text x="16" y="326" fontSize="9" className="fill-steel font-mono">
              © OpenStreetMap · stilisiert
            </text>
          </svg>
        </div>
        <ul>
          {ROWS.map((r, i) => (
            <li key={r.title} className={cn("flex items-center gap-3 px-3.5 py-3", i > 0 && "border-rule border-t")}>
              <ScoreRing value={r.score} />
              <span className="min-w-0">
                <span className="line-clamp-2 text-[0.8125rem] leading-snug font-medium">{r.title}</span>
                <span className="text-steel mt-1 flex items-center gap-2 font-mono text-[0.625rem]">
                  {r.meta}
                  <span
                    className={cn(
                      "rounded-[2px] px-1 py-px text-white",
                      r.tone === "urgent" ? "bg-deadline-urgent" : "bg-deadline-ok",
                    )}
                  >
                    {r.due}
                  </span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
