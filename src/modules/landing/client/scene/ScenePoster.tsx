import { BLD_A, BLD_C, BRIDGE, COMPANIES, CRANE, NEW_ROAD, PIT, RAIL_Z, RIVER_W, SITE } from "./engine/layout";
import { C } from "./engine/palette";

/**
 * Statischer Fallback (kein WebGL / Reduced Motion): derselbe Absteckplan als SVG.
 * Reine Server-taugliche Komponente ohne three.js.
 */
const S = 2.6;
const W = 1440;
const H = 900;
const X = (x: number) => W / 2 + 60 + x * S;
const Z = (z: number) => H / 2 + z * S;
const riverX = (z: number) => -112 + Math.sin(z * 0.018 + 0.6) * 9 + Math.sin(z * 0.047) * 3;

function contour(k: number) {
  const r0 = 26 + k * 21;
  let d = "";
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r = r0 * (1 + 0.12 * Math.sin(a * 2 + k * 1.7) + 0.06 * Math.sin(a * 5 + k));
    d += `${i ? "L" : "M"}${X(60 + Math.cos(a) * r * 1.25).toFixed(1)} ${Z(-40 + Math.sin(a) * r).toFixed(1)}`;
  }
  return d;
}

function bank(side: number) {
  let d = "";
  for (let z = -180; z <= 180; z += 6) d += `${z === -180 ? "M" : "L"}${X(riverX(z) + (side * RIVER_W) / 2).toFixed(1)} ${Z(z).toFixed(1)}`;
  return d;
}

const rect = (b: { x0: number; x1: number; z0: number; z1: number }) => ({
  x: X(b.x0),
  y: Z(b.z0),
  width: (b.x1 - b.x0) * S,
  height: (b.z1 - b.z0) * S,
});

export function ScenePoster({ className }: { className?: string }) {
  const chalk = C.chalk;
  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%", background: C.night, overflow: "hidden" }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: "block" }}>
        <g fill="none" stroke={chalk} strokeLinecap="round">
          {Array.from({ length: 9 }, (_, k) => (
            <path key={k} d={contour(k)} strokeOpacity={k % 4 === 0 ? 0.32 : 0.16} strokeWidth={1} />
          ))}
          <path d={bank(-1)} strokeOpacity={0.55} />
          <path d={bank(1)} strokeOpacity={0.55} />
          <line x1={X(SITE.x1)} y1={Z(0)} x2={W} y2={Z(0)} strokeOpacity={0.6} />
          <line x1={X(SITE.x1)} y1={Z(-4.5)} x2={W} y2={Z(-4.5)} strokeOpacity={0.3} />
          <line x1={X(SITE.x1)} y1={Z(4.5)} x2={W} y2={Z(4.5)} strokeOpacity={0.3} />
          <line x1={X(SITE.x0)} y1={Z(NEW_ROAD.z)} x2={X(BRIDGE.x0 - 8)} y2={Z(NEW_ROAD.z)} strokeOpacity={0.7} strokeDasharray="8 7" />
          <rect {...rect({ x0: BRIDGE.x0, x1: BRIDGE.x1, z0: NEW_ROAD.z - 5, z1: NEW_ROAD.z + 5 })} strokeOpacity={0.7} />
          <line x1={0} y1={Z(RAIL_Z)} x2={W} y2={Z(RAIL_Z)} strokeOpacity={0.55} strokeDasharray="20 14" />
          <rect {...rect(SITE)} strokeOpacity={0.8} strokeDasharray="6 5" />
          {[BLD_A, BLD_C, PIT].map((b, i) => (
            <g key={i} strokeOpacity={0.75}>
              <rect {...rect(b)} />
              <line x1={X(b.x0)} y1={Z(b.z0)} x2={X(b.x1)} y2={Z(b.z1)} strokeOpacity={0.3} />
              <line x1={X(b.x1)} y1={Z(b.z0)} x2={X(b.x0)} y2={Z(b.z1)} strokeOpacity={0.3} />
            </g>
          ))}
          <circle cx={X(CRANE.x)} cy={Z(CRANE.z)} r={CRANE.jib * S} strokeOpacity={0.4} strokeDasharray="6 6" />
          {COMPANIES.filter((c) => c.score < 60).map((c, i) => (
            <line key={i} x1={X(0)} y1={Z(0)} x2={X(c.x)} y2={Z(c.z)} stroke={C.steel} strokeDasharray="5 6" strokeOpacity={0.7} />
          ))}
        </g>
        <g stroke={C.mark} fill="none">
          {COMPANIES.filter((c) => c.score >= 60).map((c, i) => (
            <g key={i}>
              <path d={`M${X(0)} ${Z(0)} Q ${X(c.x / 2)} ${Z(c.z / 2) - 60} ${X(c.x)} ${Z(c.z)}`} strokeWidth={1 + ((c.score - 60) / 40) * 3} />
              <circle cx={X(c.x)} cy={Z(c.z)} r={7} strokeWidth={1.5} />
            </g>
          ))}
          <circle cx={X(0)} cy={Z(0)} r={10} strokeWidth={2} />
          <circle cx={X(0)} cy={Z(0)} r={26} strokeWidth={1} strokeOpacity={0.45} />
          <line x1={X(0) - 18} y1={Z(0)} x2={X(0) + 18} y2={Z(0)} strokeWidth={1.5} />
          <line x1={X(0)} y1={Z(0) - 18} x2={X(0)} y2={Z(0) + 18} strokeWidth={1.5} />
        </g>
        <g fontFamily="var(--font-plex-mono), ui-monospace, monospace" fontSize={12} letterSpacing="0.08em" fill={chalk}>
          <text x={X(0) + 22} y={Z(0) - 40} fill="#FF4FA3">
            TED · DEMO-000142-2026
          </text>
          <text x={X(0) + 22} y={Z(0) - 24} fillOpacity={0.75}>
            ERSATZNEUBAU BRÜCKE ÜBER DIE NAAB
          </text>
        </g>
      </svg>
    </div>
  );
}

export default ScenePoster;
