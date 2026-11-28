"use client";

import type { BeamerStats } from "@/shared/contracts/presentation";
import { CountUp } from "../present-parts";

type Activity = BeamerStats["activity"][number];

export const DEFAULT_JOIN_URL = "https://foresight.maximwerner.de/join";
export const displayUrl = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");

/* ───────── Kennzahlen ───────── */

export function Kpis({ counts, size = "lg" }: { counts: BeamerStats["counts"] | undefined; size?: "lg" | "md" }) {
  const c = counts ?? { joined: 0, analyzed: 0, matches: 0 };
  const items = [
    { label: "Beigetreten", value: c.joined },
    { label: "Analysiert", value: c.analyzed },
    { label: "Passende Ausschreibungen", value: c.matches, accent: true },
  ];
  const big = size === "lg";
  return (
    <dl className="flex flex-col" style={{ gap: big ? 44 : 28 }}>
      {items.map((it) => (
        <div key={it.label} className="flex flex-col" style={{ gap: big ? 6 : 2 }}>
          <dt style={{ fontSize: big ? 24 : 20, color: "var(--fp-dim)", fontWeight: 500, letterSpacing: "0.01em" }}>{it.label}</dt>
          <dd
            style={{
              fontSize: big ? 112 : 76,
              lineHeight: 1,
              fontWeight: 650,
              letterSpacing: "-0.035em",
              color: it.accent ? "var(--fp-accent-2)" : "var(--fp-fg)",
            }}
          >
            <CountUp value={it.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ───────── Aktivitätsliste (anonyme Labels, feste Höhe) ───────── */

const ROW_H = 72;
const MAX_ROWS = 7;

function text(a: Activity) {
  switch (a.kind) {
    case "joined":
      return "ist beigetreten";
    case "profiled":
      return "Profil erstellt";
    case "matched":
      return a.count === 1 ? "1 passende Ausschreibung" : a.count ? `${a.count} passende Ausschreibungen` : "Analyse abgeschlossen";
    case "error":
      return "Analyse nicht möglich";
  }
}

function ago(iso: string, now: number) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 45) return "jetzt";
  const m = Math.round(s / 60);
  if (m < 60) return `vor ${m} Min.`;
  return `vor ${Math.round(m / 60)} Std.`;
}

export function ActivityList({ activity, now }: { activity: Activity[]; now: number }) {
  // Neue Zeilen werden neu gemountet und spielen dabei einmal die Einblendung ab; bestehende gleiten nur.
  const rows = activity.slice(0, MAX_ROWS + 1);

  return (
    <div className="fp-activity" style={{ height: ROW_H * MAX_ROWS }}>
      {rows.length === 0 && (
        <div style={{ fontSize: 24, color: "var(--fp-faint)", paddingTop: 18 }}>Noch keine Aktivität – gleich geht es los.</div>
      )}
      {rows.map((a, i) => (
        <div
          key={a.id}
          className="fp-activity-row"
          data-new="true"
          style={{ transform: `translateY(${i * ROW_H}px)`, opacity: i >= MAX_ROWS ? 0 : 1 }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 12,
              height: 12,
              flex: "none",
              borderRadius: 99,
              background:
                a.kind === "matched" ? "var(--fp-accent-2)" : a.kind === "error" ? "rgba(160,170,190,0.6)" : "transparent",
              border: a.kind === "matched" || a.kind === "error" ? "none" : "2px solid var(--fp-accent-2)",
              boxShadow: a.kind === "matched" ? "0 0 16px rgba(156,192,255,0.6)" : "none",
            }}
          />
          <span className="flex min-w-0 flex-1 flex-col" style={{ gap: 2 }}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate" style={{ fontSize: 25, fontWeight: 600, lineHeight: 1.15 }}>
                {a.anonLabel}
              </span>
              <span className="tabular-nums" style={{ fontSize: 18, color: "var(--fp-faint)", flex: "none" }}>
                {ago(a.at, now)}
              </span>
            </span>
            <span className="truncate" style={{ fontSize: 20, lineHeight: 1.2, color: a.kind === "matched" ? "var(--fp-accent-2)" : "var(--fp-dim)" }}>
              {text(a)}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
