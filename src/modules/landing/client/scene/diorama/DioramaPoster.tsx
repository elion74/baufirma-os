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

const HOUSES: [number, number, number, number, number][] = [
  [-70, -38, 7, 9, 5.5],
  [-63, -26, 8, 10, 6],
  [-70, -14, 6, 8, 5],
  [-65, 0, 7, 9, 5.5],
  [-70, 28, 7, 10, 5],
  [-62, 39, 8, 8, 6],
];
const BLOCKS: [number, number, number, number, number][] = [
  [46, -27, 14, 10, 2],
  [60, -15, 11, 9, 3],
  [-24, 31, 14, 10, 2],
  [-4, 34, 11, 8, 2],
];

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
        {/* Kontext: Häuser, Bürobauten */}
        {HOUSES.map(([x, z, w, d, h], i) => (
          <g key={`h${i}`}>
            {box(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, h, D.white, "#E9E9E6", "#DADAD6")}
            <path d={poly([[x - w / 2 - 0.3, h, z + d / 2 + 0.3], [x + w / 2 + 0.3, h, z + d / 2 + 0.3], [x, h + w * 0.36, z + d / 2 + 0.3]])} fill="#E3E3E0" />
            <path d={poly([[x, h + w * 0.36, z + d / 2 + 0.3], [x + w / 2 + 0.3, h, z + d / 2 + 0.3], [x + w / 2 + 0.3, h, z - d / 2 - 0.3], [x, h + w * 0.36, z - d / 2 - 0.3]])} fill={D.paper} />
          </g>
        ))}
        {BLOCKS.map(([x0b, z0b, w, d, f], i) => (
          <g key={`b${i}`}>
            {box(x0b, x0b + w, z0b, z0b + d, 0, f * 3.1 + 0.7, D.white, "#E7E7E4", "#DCDCD8")}
            {Array.from({ length: f }, (_, k) => (
              <path key={k} d={`M${pt(x0b + 0.3, k * 3.1 + 2.0, z0b + d)}L${pt(x0b + w - 0.3, k * 3.1 + 2.0, z0b + d)}`} stroke={D.glass} strokeWidth={5} />
            ))}
          </g>
        ))}
        {/* Schwellen */}
        {Array.from({ length: Math.floor((x1 - RAIL.sleepersTo) / 1.6) }, (_, i) => RAIL.sleepersTo + i * 1.6).map((x) => (
          <path key={`s${x}`} d={`M${pt(x, 0.7, RAIL.z - 1.3)}L${pt(x, 0.7, RAIL.z + 1.3)}`} stroke={D.concrete} strokeWidth={2} />
        ))}
        {/* Kran (Gitter angedeutet) */}
        <path d={`M${pt(13.5, 0, -15)}L${pt(13.5, 30, -15)}`} stroke={D.steel} strokeWidth={4} />
        <path d={`M${pt(13.5, 30, -15)}L${pt(13.5, 37, -15)}M${pt(3.5, 31, -15)}L${pt(44, 31, -15)}M${pt(13.5, 37, -15)}L${pt(36, 32.5, -15)}M${pt(13.5, 37, -15)}L${pt(4, 31.6, -15)}`} stroke={D.steel} strokeWidth={1.5} fill="none" />
        <path d={`M${pt(30, 31, -15)}L${pt(30, 18, -15)}`} stroke={D.dark} strokeWidth={1} />
        <rect x={P(30, 18, -15)[0] - 6} y={P(30, 18, -15)[1]} width={12} height={5} fill={D.concrete} stroke={D.steel} strokeWidth={0.6} />
        {TREES.map(([x, z, r], i) => {
          const [cx, cy] = P(x, 3.6 * r, z);
          const [bx, by] = P(x, 0, z);
          return (
            <g key={i}>
              <ellipse cx={bx + r * 7} cy={by + 2} rx={r * 9} ry={r * 3.5} fill="#000" opacity={0.06} />
              <path d={`M${bx} ${by}L${cx} ${cy}`} stroke={D.trunk} strokeWidth={1.6} />
              <circle cx={cx} cy={cy} r={r * 9} fill={i % 5 === 0 ? D.treeLight : D.tree} />
            </g>
          );
        })}
        {ZONES.map((q) => {
          const hl = highlights[q.id];
          if (!hl || hl.count <= 0) return null;
          return <path key={`o${q.id}`} d={poly([[q.x0, 0.3, q.z0], [q.x1, 0.3, q.z0], [q.x1, 0.3, q.z1], [q.x0, 0.3, q.z1]])} fill={D.accent} fillOpacity={0.06} stroke={D.accent} strokeOpacity={hl.top ? 0.9 : 0.55} strokeWidth={1.2} strokeLinejoin="round" />;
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
