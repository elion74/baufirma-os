"use client";

import { useEffect, useState } from "react";
import { CATEGORY_LABEL } from "@/shared/categories";
import type { ParticipantStatus, SystemStatus, TeamParticipant } from "@/shared/contracts/presentation";
import { cn } from "@/shared/lib/utils";
import { Switch } from "@/shared/ui/switch";
import { PITCH_SLIDES } from "../deck-adapter";
import { formatNumber } from "../present-parts";

export function Panel({ title, aside, className, children }: { title: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("bg-card border-border flex min-h-0 flex-col rounded-xl border", className)}>
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border/70 px-4">
        <h2 className="text-[13px] font-semibold tracking-wide">{title}</h2>
        {aside}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}

export const Kbd = ({ children }: { children: React.ReactNode }) => (
  <kbd className="border-border text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 font-mono text-[11px] leading-none">
    {children}
  </kbd>
);

/* ───────── Zeit ───────── */

export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function since(iso: string | null, now: number) {
  if (!iso) return "–";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return `vor ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `vor ${m} min`;
  return `vor ${Math.round(m / 60)} h`;
}

const TIMER_KEY = "fs-control-timer";
type TimerState = { running: boolean; startedAt: number; acc: number };

/** Präsentationstimer; übersteht Neuladen (localStorage). */
export function useTimer() {
  const [t, setT] = useState<TimerState>({ running: false, startedAt: 0, acc: 0 });
  useEffect(() => {
    try {
      const v = localStorage.getItem(TIMER_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- gespeicherten Stand übernehmen
      if (v) setT(JSON.parse(v) as TimerState);
    } catch {
      /* egal */
    }
  }, []);
  const save = (n: TimerState) => {
    setT(n);
    try {
      localStorage.setItem(TIMER_KEY, JSON.stringify(n));
    } catch {
      /* egal */
    }
  };
  return {
    elapsed: (now: number) => t.acc + (t.running ? now - t.startedAt : 0),
    running: t.running,
    toggle: () => save(t.running ? { running: false, startedAt: 0, acc: t.acc + Date.now() - t.startedAt } : { running: true, startedAt: Date.now(), acc: t.acc }),
    start: () => !t.running && save({ running: true, startedAt: Date.now(), acc: t.acc }),
    reset: () => save({ running: false, startedAt: 0, acc: 0 }),
  };
}

export const PLANNED_MS = PITCH_SLIDES.reduce((s, x) => s + x.durationSec, 0) * 1000;

/* ───────── Teilnehmer ───────── */

const STEPS: { key: ParticipantStatus; label: string }[] = [
  { key: "joined", label: "Beigetreten" },
  { key: "profiling", label: "Profil wird erstellt" },
  { key: "analyzing", label: "Analyse läuft" },
  { key: "matching", label: "Matching läuft" },
  { key: "done", label: "Ergebnisse" },
];

export function StatusSteps({ status }: { status: ParticipantStatus }) {
  const idx = status === "error" ? -1 : STEPS.findIndex((s) => s.key === status);
  const label = status === "error" ? "Fehler" : STEPS[idx]?.label;
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex items-center gap-1" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span
            key={s.key}
            className={cn(
              "h-1.5 w-3.5 rounded-full",
              status === "error" ? "bg-danger/70" : i < idx ? "bg-brand-300/70" : i === idx ? (status === "done" ? "bg-success" : "bg-brand-300 animate-pulse") : "bg-muted",
            )}
          />
        ))}
      </div>
      <span className={cn("text-[13px] whitespace-nowrap", status === "error" ? "text-danger" : status === "done" ? "text-foreground" : "text-muted-foreground")}>
        {label}
      </span>
    </div>
  );
}

export function ParticipantTable({
  rows,
  now,
  onExclude,
}: {
  rows: TeamParticipant[];
  now: number;
  onExclude: (p: TeamParticipant, excluded: boolean) => void;
}) {
  if (!rows.length)
    return (
      <div className="text-muted-foreground flex h-full min-h-32 items-center justify-center px-6 text-center text-sm">
        Noch keine Teilnehmer in dieser Session. Sobald jemand den QR-Code scannt, erscheint er hier.
      </div>
    );
  return (
    <table className="w-full border-separate border-spacing-0 text-left text-[13px]">
      <thead className="bg-card text-muted-foreground sticky top-0 z-10 text-[11px] font-medium tracking-wide uppercase">
        <tr className="[&>th]:border-border/70 [&>th]:h-9 [&>th]:border-b [&>th]:px-3 [&>th]:font-medium">
          <th>Teilnehmer</th>
          <th>Ort · Kategorien</th>
          <th>Status</th>
          <th className="text-right">Treffer</th>
          <th>Online</th>
          <th className="text-right">Beamer</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.participantId} className={cn("[&>td]:border-border/50 align-top [&>td]:border-b [&>td]:px-3 [&>td]:py-2.5", p.excluded && "opacity-50")}>
            <td className="min-w-40">
              <div className="font-medium">{p.anonLabel}</div>
              <div className="text-muted-foreground truncate">{p.companyName ?? "ohne Firmennamen"}</div>
              <div className="text-muted-foreground/70 text-[12px] tabular-nums">beigetreten {since(p.joinedAt, now)}</div>
            </td>
            <td className="min-w-36">
              <div>{p.city ?? <span className="text-muted-foreground">Ort unbekannt</span>}</div>
              <div className="text-muted-foreground">{p.categories.length ? p.categories.map((c) => CATEGORY_LABEL[c]).join(", ") : "–"}</div>
            </td>
            <td className="min-w-48">
              <StatusSteps status={p.status} />
              {p.error && <div className="text-danger/90 mt-1 max-w-64 text-[12px] leading-snug">{p.error}</div>}
            </td>
            <td className="text-right font-medium tabular-nums">{p.status === "done" ? p.matchCount : "–"}</td>
            <td>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={cn("size-2 rounded-full", p.connected ? "bg-success" : "bg-muted-foreground/40")} />
                {p.connected ? "ja" : "nein"}
              </span>
            </td>
            <td className="text-right">
              <label className="inline-flex items-center gap-2 text-[12px]">
                <span className="text-muted-foreground">{p.excluded ? "ausgeblendet" : "sichtbar"}</span>
                <Switch size="sm" checked={!p.excluded} onCheckedChange={(v) => onExclude(p, !v)} aria-label={`${p.anonLabel} auf dem Beamer zeigen`} />
              </label>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ───────── Systemstatus ───────── */

type Tone = "ok" | "warn" | "bad" | "off";
const TONE: Record<Tone, string> = { ok: "bg-success", warn: "bg-warning", bad: "bg-danger", off: "bg-muted-foreground/40" };

function Row({ tone, label, value, detail }: { tone: Tone; label: string; value: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div className="border-border/50 grid grid-cols-[auto_1fr_auto] items-baseline gap-x-2.5 border-b px-4 py-2 last:border-b-0">
      <span className={cn("size-2 translate-y-[-1px] rounded-full", TONE[tone])} />
      <span className="text-[13px]">{label}</span>
      <span className="text-right text-[13px] tabular-nums">{value}</span>
      {detail && <span className="text-muted-foreground col-span-2 col-start-2 text-[12px] leading-snug">{detail}</span>}
    </div>
  );
}

function Meter({ value, max }: { value: number; max: number }) {
  const k = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="bg-muted relative h-1.5 w-16 overflow-hidden rounded-full">
        <span className={cn("absolute inset-y-0 left-0 rounded-full", k > 0.85 ? "bg-danger" : k > 0.6 ? "bg-warning" : "bg-brand-300")} style={{ width: `${k * 100}%` }} />
      </span>
      {formatNumber(value)}/{formatNumber(max)}
    </span>
  );
}

export function SystemPanel({
  system,
  systemError,
  backend,
  lastOkAt,
  beamerPresent,
  eventStatus,
  now,
}: {
  system: SystemStatus | undefined;
  systemError: string | null;
  backend: "live" | "reconnecting" | "offline" | "connecting" | "unauthorized";
  lastOkAt: number;
  beamerPresent: boolean;
  eventStatus: string | null;
  now: number;
}) {
  const g = system?.gemini;
  const ted = system?.ted;
  const recentErr = (iso: string | null | undefined, ok: string | null | undefined) =>
    !!iso && (!ok || Date.parse(iso) > Date.parse(ok)) && now - Date.parse(iso) < 15 * 60_000;
  return (
    <div>
      <Row
        tone={backend === "live" ? "ok" : backend === "connecting" ? "off" : "bad"}
        label="Backend / Live-Verbindung"
        value={backend === "live" ? "verbunden" : backend === "connecting" ? "verbinde …" : backend === "unauthorized" ? "nicht angemeldet" : "unterbrochen"}
        detail={lastOkAt ? `letzte Antwort ${since(new Date(lastOkAt).toISOString(), now)}` : undefined}
      />
      <Row tone={beamerPresent ? "ok" : "off"} label="Beamer-Fenster (dieser Browser)" value={beamerPresent ? "geöffnet" : "nicht erkannt"} />
      <Row
        tone={eventStatus === "open" ? "ok" : eventStatus ? "warn" : "off"}
        label="Aktive Session"
        value={eventStatus === "open" ? "nimmt Teilnehmer an" : eventStatus === "closed" ? "geschlossen" : eventStatus ?? "keine"}
      />
      {!system ? (
        <Row tone="off" label="Systemstatus" value={systemError ? "nicht abrufbar" : "lädt …"} detail={systemError ?? undefined} />
      ) : (
        <>
          <Row tone={system.database ? "ok" : "bad"} label="Datenbank" value={system.database ? "erreichbar" : "Fehler"} />
          <Row
            tone={!g?.configured ? "bad" : recentErr(g.lastErrorAt, g.lastSuccessAt) ? "warn" : "ok"}
            label={`Gemini${g?.model ? ` · ${g.model}` : ""}`}
            value={g?.configured ? `Erfolg ${since(g.lastSuccessAt, now)}` : "nicht konfiguriert"}
            detail={g?.lastError ? `Letzter Fehler ${since(g.lastErrorAt, now)}: ${g.lastError}` : undefined}
          />
          <Row
            tone={g && g.maxCallsPerHour && g.callsLastHour / g.maxCallsPerHour > 0.85 ? "warn" : "ok"}
            label="Rate-Limit (Aufrufe/Stunde)"
            value={g ? <Meter value={g.callsLastHour} max={g.maxCallsPerHour} /> : "–"}
            detail={g ? `Warteschlange: ${g.queueLength}` : undefined}
          />
          <Row
            tone={recentErr(ted?.lastErrorAt, ted?.lastSuccessAt) ? "warn" : ted?.tenders ? "ok" : "off"}
            label="TED-Ausschreibungen"
            value={formatNumber(ted?.tenders ?? 0)}
            detail={`Import ${since(ted?.lastImportAt ?? null, now)}${ted?.lastError ? ` · Fehler: ${ted.lastError}` : ""}`}
          />
          <Row
            tone={system.sessions.max && system.sessions.active / system.sessions.max > 0.9 ? "warn" : "ok"}
            label="Kapazität (Sessions)"
            value={<Meter value={system.sessions.active} max={system.sessions.max} />}
          />
        </>
      )}
    </div>
  );
}
