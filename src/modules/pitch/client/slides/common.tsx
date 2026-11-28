import type { ReactNode } from "react";

/** Kopfzeile jeder Inhaltsfolie: Nummer + Thema (Foresight-Blau). */
export function Kicker({ n, children, className = "" }: { n: number; children: ReactNode; className?: string }) {
  return (
    <div className={`p-kicker ${className}`}>
      <span className="k-n">{String(n).padStart(2, "0")}</span>
      <span>{children}</span>
    </div>
  );
}

/** Mehrzeilige Überschrift mit Zeilenmasken (Reveal über `.<cls> > span > span`). */
export function Lines({ lines, dimFrom = Infinity }: { lines: string[]; dimFrom?: number }) {
  return (
    <>
      {lines.map((l, i) => (
        <span key={i} className={`p-mask${i >= dimFrom ? " p-dim" : ""}`}>
          <span>{l}</span>
        </span>
      ))}
    </>
  );
}
