"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { BeamerStats } from "@/shared/contracts/presentation";
import { MapRenderer } from "./map-renderer";

export type GermanyMapHandle = { intro: () => void; fps: () => number };

type Props = {
  stats: BeamerStats | undefined;
  /** Render-Takt läuft nur, wenn die Karte sichtbar ist */
  active: boolean;
  /** keine Auftritte (Abschluss) */
  quiet?: boolean;
  /** Breite/Höhe der Kartenfläche in Bühnenpixeln */
  width: number;
  height: number;
  /** Bühnenskalierung × devicePixelRatio */
  pixelScale: number;
  reduced: boolean;
  className?: string;
};

export const GermanyMap = forwardRef<GermanyMapHandle, Props>(function GermanyMap(
  { stats, active, quiet = false, width, height, pixelScale, reduced, className },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<MapRenderer | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const font = getComputedStyle(document.body).fontFamily || "Inter, sans-serif";
    const r = new MapRenderer(c, { reduced, fontFamily: font });
    rendererRef.current = r;
    if (process.env.NODE_ENV !== "production") (window as unknown as { __fpMap?: MapRenderer }).__fpMap = r;
    return () => {
      r.destroy();
      rendererRef.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    rendererRef.current?.setSize(width, height, pixelScale);
  }, [width, height, pixelScale, reduced]);

  useEffect(() => {
    if (stats) rendererRef.current?.setData(stats);
  }, [stats, reduced]);

  useEffect(() => {
    rendererRef.current?.setActive(active);
  }, [active, reduced]);

  useEffect(() => {
    rendererRef.current?.setQuiet(quiet);
  }, [quiet, reduced]);

  useImperativeHandle(ref, () => ({
    intro: () => rendererRef.current?.intro(),
    fps: () => rendererRef.current?.currentFps ?? 0,
  }));

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width, height, display: "block" }}
      role="img"
      aria-label="Deutschlandkarte mit teilnehmenden Unternehmen und passenden Ausschreibungen"
    />
  );
});
