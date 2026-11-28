import { ZONE_LABEL, type ZoneHighlight, type ZoneId } from "../diorama";
import { D } from "./palette";
import { BLD, BRIDGE, PLATE, RAIL, RIVER, ROAD, ROADWORK, TRENCH, ZONES, riverX } from "./layout";

/**
 * Statischer Fallback für das Diorama (kein WebGL / Reduced Data): dasselbe Modell als
 * axonometrische SVG-Illustration im hellen Modellbau-Look. Server-tauglich, ohne three.js.
 */
const W = 1600;
const H = 900;
const S = 7.2;
const P = (x: number, y: number, z: number) => [W / 2 + (x * 0.97 + z * 0.24) * S, H / 2 + 40 + (z * 0.5 - x * 0.06) * S - y * S * 0.86] as const;
const pt = (x: number, y: number, z: number) => P(x, y, z).map((v) => v.toFixed(1)).join(" ");
const poly = (pts: [number, number, number][]) => "M" + pts.map((p) => pt(...p)).join("L") + "Z";

function box(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, top: string, front: string, side: string, key?: string) {
  return (
    <g key={key}>
      <path d={poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])} fill={front} />
      <path d={poly([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]])} fill={side} />
      <path d={poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])} fill={top} />
    </g>
  );
}

const TREES: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const x = PLATE.x0 + 3 + r() * (PLATE.w - 6);
    const z = i < 30 ? PLATE.z0 + 2 + r() * 5 : PLATE.z0 + 3 + r() * (PLATE.d - 6);
    if (Math.abs(x - riverX(z)) < RIVER.bank) continue;
    if (Math.abs(z - ROAD.z) < 7 || Math.abs(z - RAIL.z) < 6) continue;
    if (ZONES.some((q) => x > q.x0 - 2 && x < q.x1 + 2 && z > q.z0 - 2 && z < q.z1 + 2)) continue;
    out.push([x, z, 1.1 + r() * 0.7]);
  }
  return out.sort((a, b) => a[1] - b[1]);
})();

export function DioramaPoster({ className, highlights = {} }: { className?: string; highlights?: Partial<Record<ZoneId, ZoneHighlight>> }) {
  const { x0, x1, z0, z1, base } = PLATE;
  const river: [number, number, number][] = [];
  for (let z = z0; z <= z1; z += 4) river.push([riverX(z) - RIVER.half - 2, 0, z]);
  for (let z = z1; z >= z0; z -= 4) river.push([riverX(z) + RIVER.half + 2, 0, z]);
  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%", background: D.bg, overflow: "hidden" }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} role="img" aria-label="Modell der Baustellenwelt">
        <defs>
          <filter id="dp-soft" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
        </defs>
        <path d={poly([[x0, base - 4, z1 + 2], [x1, base - 4, z1 + 2], [x1 + 4, base - 4, z0], [x0 + 4, base - 4, z0]])} fill="#000" opacity={0.08} filter="url(#dp-soft)" transform="translate(10 26)" />
        {box(x0 - 1, x1 + 1, z0 - 1, z1 + 1, base - 3, base - 0.3, D.white, D.white, "#E6E6E3")}
        {box(x0, x1, z0, z1, base, 0, D.terrain, D.section, "#BEBEBA")}
        <path d={poly(river)} fill={D.water} />
        <path d={poly([[x0, 0, ROAD.z - ROAD.half], [x1, 0, ROAD.z - ROAD.half], [x1, 0, ROAD.z + ROAD.half], [x0, 0, ROAD.z + ROAD.half]])} fill={D.road} />
        <path d={poly([[ROADWORK.x0, 0, ROAD.z - ROAD.half], [ROADWORK.fresh, 0, ROAD.z - ROAD.half], [ROADWORK.fresh, 0, ROAD.z + ROAD.half], [ROADWORK.x0, 0, ROAD.z + ROAD.half]])} fill={D.gravel} />
        <path d={poly([[RAIL.x0, 0, RAIL.z - 2.6], [x1, 0, RAIL.z - 2.6], [x1, 0, RAIL.z + 2.6], [RAIL.x0, 0, RAIL.z + 2.6]])} fill={D.gravel} />
        {[-0.72, 0.72].map((o) => (
          <path key={o} d={`M${pt(RAIL.railsTo, 0.8, RAIL.z + o)}L${pt(x1, 0.8, RAIL.z + o)}`} stroke={D.anthracite} strokeWidth={1.4} />
        ))}
        <path d={poly([[TRENCH.x0, 0, TRENCH.z0], [TRENCH.x1, 0, TRENCH.z0], [TRENCH.x1, 0, TRENCH.z1], [TRENCH.x0, 0, TRENCH.z1]])} fill={D.soil} stroke={D.steel} strokeWidth={1} />
        {box(BRIDGE.x0, BRIDGE.x1, ROAD.z - ROAD.half - 0.6, ROAD.z + ROAD.half + 0.6, -1, 0.6, D.white, "#E4E4E1", "#DADAD6")}
        {box(BLD.x0, BLD.x1, BLD.z0, BLD.z1, 0, 16, D.white, "#E7E7E4", "#DCDCD8")}
        {[1, 2, 3].map((f) => (
          <path key={f} d={`M${pt(BLD.x0 + 0.4, f * 3.1 - 1.2, BLD.z1)}L${pt(BLD.x1 - 0.4, f * 3.1 - 1.2, BLD.z1)}`} stroke={D.glass} strokeWidth={9} />
        ))}
        <path d={`M${pt(13.5, 0, -15)}L${pt(13.5, 30, -15)}M${pt(3.5, 31, -15)}L${pt(44, 31, -15)}`} stroke={D.steel} strokeWidth={3} fill="none" />
        {TREES.map(([x, z, r], i) => {
          const [cx, cy] = P(x, 3.6 * r, z);
          return <circle key={i} cx={cx} cy={cy} r={r * 9} fill={i % 5 === 0 ? D.treeLight : D.tree} />;
        })}
        {ZONES.map((q) => {
          const hl = highlights[q.id];
          if (!hl || hl.count <= 0) return null;
          const [cx, cy] = P(...q.anchor);
          const label = `${ZONE_LABEL[q.id]} · ${hl.count}`;
          const w = label.length * 7.4 + 22;
          return (
            <g key={q.id} transform={`translate(${cx - w / 2} ${cy - 30})`}>
              <rect width={w} height={26} rx={6} fill="#fff" stroke={hl.top ? D.accent : "rgba(20,22,24,0.16)"} />
              <text x={w / 2} y={17.5} textAnchor="middle" fontSize={13} fontFamily="Inter, ui-sans-serif, system-ui, sans-serif" fill="#1c1d1f">
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default DioramaPoster;
