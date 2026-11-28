"use client";

import { useMemo } from "react";
import QRCode from "qrcode";

/**
 * QR-Code als ein einziger SVG-Pfad (gestochen scharf in jeder Größe, crispEdges).
 * Fehlerkorrektur „M“ hält die Module groß (Version 3–4 für die Join-URL) und bleibt robust gegen Beamer-Unschärfe.
 * Ruhezone: 4 Module (Norm), dunkel auf Weiß für maximalen Kontrast.
 */
export const QUIET = 4;

export function qrPath(text: string) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const data = qr.modules.data;
  let d = "";
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!data[y * n + x]) {
        x++;
        continue;
      }
      // zusammenhängende Läufe einer Zeile als ein Rechteck
      let w = 1;
      while (x + w < n && data[y * n + x + w]) w++;
      d += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`;
      x += w;
    }
  }
  return { d, size: n + QUIET * 2, modules: n };
}

export function QrCode({ text, className, label }: { text: string; className?: string; label: string }) {
  const { d, size } = useMemo(() => qrPath(text), [text]);
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      data-qr-text={text}
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#0b1020" className="fp-qr-modules" />
    </svg>
  );
}
