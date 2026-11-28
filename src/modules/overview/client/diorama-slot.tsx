"use client";

import type {
  DioramaProps,
  ZoneId,
} from "@/modules/landing/client/scene/diorama";
import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { canRenderWebGL } from "@/modules/landing/client/scene/webgl";
import { cn } from "@/shared/lib/utils";

/* ──────────────────────────────────────────────────────────────────────────
 * ORCHESTRATOR-SWAP: Sobald `Diorama` aus "@/modules/landing/client/scene" existiert,
 * die folgende Zeile ersetzen durch (plus `import dynamic from "next/dynamic"` oben):
 *
 *   const Diorama = dynamic(() => import("@/modules/landing/client/scene").then((m) => m.Diorama), { ssr: false, loading: () => <DioramaPlaceholder /> });
 * ────────────────────────────────────────────────────────────────────────── */
const Diorama3D = dynamic(
  () => import("@/modules/landing/client/scene").then((m) => m.Diorama),
  { ssr: false, loading: () => <DioramaPlaceholder /> },
);
const Poster = dynamic(
  () => import("@/modules/landing/client/scene").then((m) => m.DioramaPoster),
  { ssr: false, loading: () => <DioramaPlaceholder /> },
);

let webgl: boolean | null = null;
const noop = () => () => {};
function useWebGL() {
  return useSyncExternalStore(
    noop,
    () => (webgl ??= canRenderWebGL()),
    () => null,
  );
}

function Diorama(props: DioramaProps) {
  const gl = useWebGL();
  if (gl === null) return <DioramaPlaceholder />;
  if (!gl) return <Poster className={props.className} highlights={props.highlights} />;
  return <Diorama3D {...props} />;
}

/** Rahmen + Slot für die 3D-Welt. Die Szene selbst füllt den Rahmen vollständig. */
export function DioramaSlot({ className, ...props }: DioramaProps) {
  return (
    <div
      className={cn(
        "bg-muted relative aspect-[4/3] w-full overflow-hidden rounded-xl border sm:aspect-[16/9]",
        className,
      )}
    >
      <Diorama {...props} className="absolute inset-0 size-full" />
    </div>
  );
}

/* ── Platzhalter: ruhige isometrische Linienzeichnung ─────────────────── */

const S = 22;
const C30 = Math.cos(Math.PI / 6);
type P3 = readonly [number, number, number];
const iso = ([x, y, z]: P3) =>
  [(x - y) * C30 * S, ((x + y) / 2 - z) * S] as const;
const pts = (list: P3[]) =>
  list
    .map((p) =>
      iso(p)
        .map((n) => n.toFixed(1))
        .join(","),
    )
    .join(" ");

/** Quader mit sichtbaren Flächen (oben, rechts x=x1, links y=y1) */
function Box({
  x0,
  y0,
  x1,
  y1,
  h,
  z = 0,
}: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  h: number;
  z?: number;
}) {
  const t = z + h;
  return (
    <g>
      <polygon
        className="fill-[var(--gray-100)]"
        points={pts([
          [x1, y0, z],
          [x1, y1, z],
          [x1, y1, t],
          [x1, y0, t],
        ])}
      />
      <polygon
        className="fill-[var(--gray-50)]"
        points={pts([
          [x0, y1, z],
          [x1, y1, z],
          [x1, y1, t],
          [x0, y1, t],
        ])}
      />
      <polygon
        className="fill-card"
        points={pts([
          [x0, y0, t],
          [x1, y0, t],
          [x1, y1, t],
          [x0, y1, t],
        ])}
      />
    </g>
  );
}

function Line({ a, b, dash }: { a: P3; b: P3; dash?: boolean }) {
  const [x1, y1] = iso(a);
  const [x2, y2] = iso(b);
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      strokeDasharray={dash ? "4 4" : undefined}
    />
  );
}

const FOOTPRINT: Record<ZoneId, [number, number, number, number]> = {
  hochbau: [0.8, 0.8, 5.2, 4.8],
  gleisbau: [6.2, 0.8, 11.2, 4.8],
  strassenbau: [0.8, 5.6, 11.2, 7.4],
  tiefbau: [0.8, 8.2, 6.4, 11.2],
  brueckenbau: [7.2, 8.2, 11.2, 11.2],
};

function ZoneArt({ zone }: { zone: ZoneId }) {
  switch (zone) {
    case "hochbau":
      return (
        <>
          <Box x0={1.4} y0={1.4} x1={3.6} y1={3.4} h={3.2} />
          <Box x0={3.8} y0={1.6} x1={4.8} y1={4.2} h={1.4} />
        </>
      );
    case "gleisbau":
      return (
        <>
          {Array.from({ length: 9 }, (_, i) => (
            <Line
              key={i}
              a={[6.6 + i * 0.55, 2.2, 0]}
              b={[6.6 + i * 0.55, 3.4, 0]}
            />
          ))}
          <Line a={[6.4, 2.5, 0]} b={[11, 2.5, 0]} />
          <Line a={[6.4, 3.1, 0]} b={[11, 3.1, 0]} />
          <Box x0={7.4} y0={3.8} x1={10.2} y1={4.4} h={0.35} />
        </>
      );
    case "strassenbau":
      return (
        <>
          <Line a={[0.8, 6, 0]} b={[11.2, 6, 0]} />
          <Line a={[0.8, 7, 0]} b={[11.2, 7, 0]} />
          <Line a={[1.2, 6.5, 0]} b={[10.8, 6.5, 0]} dash />
        </>
      );
    case "tiefbau":
      return (
        <>
          <Line a={[1.6, 9, 0]} b={[5.6, 9, 0]} />
          <Line a={[1.6, 10.4, 0]} b={[5.6, 10.4, 0]} />
          <Line a={[1.6, 9, 0]} b={[1.6, 9, -1.1]} />
          <Line a={[5.6, 9, 0]} b={[5.6, 9, -1.1]} />
          <Line a={[1.6, 9, -1.1]} b={[5.6, 9, -1.1]} dash />
          <Line a={[1.2, 9.7, -0.6]} b={[6, 9.7, -0.6]} />
          <Box x0={5.9} y0={8.6} x1={6.3} y1={9} h={0.9} />
        </>
      );
    case "brueckenbau":
      return (
        <>
          <Line a={[7.6, 8.4, 0]} b={[7.6, 11, 0]} />
          <Line a={[10.8, 8.4, 0]} b={[10.8, 11, 0]} />
          <Box x0={8.4} y0={9.3} x1={8.8} y1={10.1} h={1.1} />
          <Box x0={9.6} y0={9.3} x1={10} y1={10.1} h={1.1} />
          <Box x0={7.4} y0={9.3} x1={11} y1={10.1} h={0.3} z={1.1} />
        </>
      );
  }
}

const ORDER: ZoneId[] = [
  "hochbau",
  "gleisbau",
  "strassenbau",
  "tiefbau",
  "brueckenbau",
];

export function DioramaPlaceholder({
  highlights,
  selectedZone,
  onZoneSelect,
  className,
}: DioramaProps) {
  return (
    <div className={cn("flex items-center justify-center", className)}>
      <svg
        viewBox="-244 -56 488 340"
        className="h-[82%] w-auto max-w-[92%] overflow-visible"
        aria-hidden="true"
        fill="none"
        strokeWidth={1}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* Grundplatte */}
        <polygon
          className="fill-card stroke-border"
          points={pts([
            [0, 0, 0],
            [12, 0, 0],
            [12, 12, 0],
            [0, 12, 0],
          ])}
        />
        <polygon
          className="fill-[var(--gray-100)] stroke-border"
          points={pts([
            [12, 0, 0],
            [12, 12, 0],
            [12, 12, -0.5],
            [12, 0, -0.5],
          ])}
        />
        <polygon
          className="fill-[var(--gray-50)] stroke-border"
          points={pts([
            [0, 12, 0],
            [12, 12, 0],
            [12, 12, -0.5],
            [0, 12, -0.5],
          ])}
        />

        {ORDER.map((zone) => {
          const [x0, y0, x1, y1] = FOOTPRINT[zone];
          const selected = selectedZone === zone;
          const active = (highlights?.[zone]?.count ?? 0) > 0;
          return (
            <g
              key={zone}
              onClick={
                onZoneSelect
                  ? () => onZoneSelect(selected ? null : zone)
                  : undefined
              }
              className={cn(
                "cursor-pointer transition-[stroke] duration-200",
                selected
                  ? "stroke-brand"
                  : active
                    ? "stroke-muted-foreground"
                    : "stroke-[var(--gray-300)]",
              )}
            >
              <polygon
                className={cn(
                  "transition-[fill] duration-200",
                  selected
                    ? "fill-brand-50"
                    : "fill-transparent hover:fill-[var(--gray-50)]",
                )}
                strokeDasharray={selected ? undefined : "2 3"}
                points={pts([
                  [x0, y0, 0],
                  [x1, y0, 0],
                  [x1, y1, 0],
                  [x0, y1, 0],
                ])}
              />
              <g className="pointer-events-none">
                <ZoneArt zone={zone} />
              </g>
            </g>
          );
        })}
      </svg>
      <p className="text-muted-foreground absolute bottom-3 left-4 flex items-center gap-2 text-xs">
        <span
          aria-hidden="true"
          className="bg-muted-foreground/50 size-1.5 rounded-full motion-safe:animate-pulse"
        />
        3D-Ansicht wird geladen
      </p>
    </div>
  );
}
