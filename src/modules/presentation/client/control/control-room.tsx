"use client";

import { ChevronLeft, ChevronRight, Copy, MonitorUp, Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { PresentationMode, TeamParticipant } from "@/shared/contracts/presentation";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { ForesightMark } from "@/shared/ui/logo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { keyToAction } from "../../model/state";
import { DEFAULT_JOIN_URL, displayUrl } from "../beamer/parts";
import { LIVE_SLIDE, PITCH_SLIDE_COUNT, PITCH_SLIDES } from "../deck-adapter";
import { SlideNotes } from "../notes/slide-notes";
import { formatNumber, useNow } from "../present-parts";
import { usePolled, usePresentationSync, useSource } from "../use-presentation";
import { clock, Kbd, Panel, ParticipantTable, PLANNED_MS, SystemPanel, useTimer } from "./control-parts";

const MODES: { mode: PresentationMode; label: string; key: string }[] = [
  { mode: "pitch", label: "Pitch", key: "P" },
  { mode: "invite", label: "Einladen", key: "I" },
  { mode: "map", label: "Karte", key: "M" },
  { mode: "closing", label: "Abschluss", key: "E" },
];

const EVENT_STATUS: Record<string, string> = { open: "offen", closed: "geschlossen", archived: "archiviert" };

/**
 * Control Room (/present/control): privat auf dem Laptop. Steuert den Beamer über team.state
 * (plus BroadcastChannel im selben Browser) und zeigt Teilnehmer, Notizen, Timer und Systemstatus.
 */
export function ControlRoom() {
  const source = useSource();
  const sync = usePresentationSync(source, "control");
  const state = sync.state;
  const now = useNow(1000) ?? 0;

  const event = usePolled(source ? source.eventsCurrent : null, 4000);
  const participants = usePolled(source ? source.participants : null, 2000);
  const beamer = usePolled(source ? source.beamer : null, 3000);
  const system = usePolled(source ? source.system : null, 10_000);
  const timer = useTimer();

  const [excludedOverride, setExcludedOverride] = useState<Record<string, boolean>>({});
  const [prepareOpen, setPrepareOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");

  // Folienzeit: seit dem letzten Folienwechsel
  const slideSince = useRef<{ slide: number; at: number }>({ slide: -1, at: 0 });
  const [slideAt, setSlideAt] = useState(0);
  useEffect(() => {
    if (!state || state.slide === slideSince.current.slide) return;
    slideSince.current = { slide: state.slide, at: Date.now() };
    setSlideAt(Date.now());
  }, [state]);

  const command = sync.command;
  const go = useCallback(
    (patch: Parameters<typeof command>[0]) => {
      command(patch);
      timer.start();
    },
    [command, timer],
  );

  // Tastenkürzel (nicht in Eingabefeldern oder Dialogen)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !state) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [role=dialog], [role=listbox], [contenteditable=true]")) return;
      if (e.key === "f" || e.key === "F") return;
      if ((e.key === " " || e.key === "Enter") && el?.closest("button, [role=switch], [role=combobox]")) return;
      const a = keyToAction(e.key, state, PITCH_SLIDE_COUNT, LIVE_SLIDE);
      if (a?.kind !== "patch") return;
      e.preventDefault();
      go(a.patch);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, go]);

  const rows = useMemo(() => {
    const list = participants.data ?? [];
    return [...list]
      .map((p) => (p.participantId in excludedOverride ? { ...p, excluded: excludedOverride[p.participantId]! } : p))
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  }, [participants.data, excludedOverride]);

  const onExclude = async (p: TeamParticipant, excluded: boolean) => {
    if (!source) return;
    setExcludedOverride((o) => ({ ...o, [p.participantId]: excluded }));
    try {
      await source.exclude({ participantId: p.participantId, excluded });
      participants.refresh();
      toast(excluded ? `${p.anonLabel} wird auf dem Beamer ausgeblendet` : `${p.anonLabel} ist wieder sichtbar`);
    } catch (e) {
      toast.error(`Ausblenden fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    } finally {
      setTimeout(
        () =>
          setExcludedOverride((o) => {
            const n = { ...o };
            delete n[p.participantId];
            return n;
          }),
        2500,
      );
    }
  };

  const prepare = async () => {
    if (!source) return;
    setBusy(true);
    try {
      const e = await source.eventsPrepare({ title: title.trim() || defaultTitle() });
      toast.success(`Neue Präsentation „${e.title}“ ist bereit`);
      setPrepareOpen(false);
      event.refresh();
      participants.refresh();
      beamer.refresh();
      timer.reset();
    } catch (e) {
      toast.error(`Vorbereiten fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  const closeEvent = async () => {
    if (!source) return;
    setBusy(true);
    try {
      await source.eventsClose();
      toast("Session geschlossen – neue Teilnehmer werden nicht mehr aufgenommen");
      setCloseOpen(false);
      event.refresh();
    } catch (e) {
      toast.error(`Schließen fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(false);
    }
  };

  const openBeamer = () => {
    const w = window.open("/present", "foresight-beamer", "popup,width=1280,height=720");
    if (!w) toast.error("Das Fenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.");
    else toast("Beamer-Fenster geöffnet: auf den zweiten Bildschirm ziehen, hineinklicken und F für Vollbild drücken.", { duration: 8000 });
  };

  const ev = event.data ?? null;
  const joinUrl = ev?.joinUrl ?? DEFAULT_JOIN_URL;
  const counts = beamer.data?.counts;
  const connected = rows.filter((p) => p.connected).length;
  const elapsed = timer.elapsed(now);
  const slide = state?.slide ?? 0;
  const conn = sync.connection;

  return (
    <div className="dark bg-background text-foreground min-h-dvh">
      {/* Kopfzeile */}
      <header className="border-border bg-background/95 sticky top-0 z-20 border-b backdrop-blur">
        <div className="flex h-14 items-center gap-4 px-5">
          <div className="flex items-center gap-2.5">
            <ForesightMark tone="onDark" className="size-6" />
            <span className="text-[15px] font-semibold">Control Room</span>
          </div>
          <div className="bg-border h-6 w-px" />
          <div className="flex min-w-0 flex-1 items-center gap-3 text-[13px]">
            <span className="truncate font-medium">{ev?.title ?? "Keine Präsentationssession"}</span>
            {ev && (
              <span
                className={cn(
                  "inline-flex h-5 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium",
                  ev.status === "open" ? "bg-success/15 text-success" : "bg-muted text-muted-foreground",
                )}
              >
                <span className={cn("size-1.5 rounded-full", ev.status === "open" ? "bg-success" : "bg-muted-foreground")} />
                {EVENT_STATUS[ev.status]}
              </span>
            )}
            <button
              type="button"
              onClick={() => void navigator.clipboard?.writeText(joinUrl).then(() => toast("Join-URL kopiert"))}
              className="text-muted-foreground hover:text-foreground inline-flex min-w-0 items-center gap-1.5 truncate"
              title="Join-URL kopieren"
            >
              <span className="truncate font-mono text-[12px]">{displayUrl(joinUrl)}</span>
              <Copy className="size-3.5 shrink-0" />
            </button>
          </div>
          <div className="flex items-center gap-4 text-[13px]">
            <span className="tabular-nums">
              <span className="font-semibold">{formatNumber(counts?.joined ?? rows.length)}</span>
              <span className="text-muted-foreground"> Teilnehmer</span>
            </span>
            <ConnectionPill conn={conn} />
            {source?.kind === "fixture" && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-300">{source.label}</span>}
            <Button variant="outline" size="sm" onClick={openBeamer}>
              <MonitorUp />
              Beamer-Fenster öffnen
            </Button>
          </div>
        </div>
        {conn !== "live" && conn !== "connecting" && (
          <div className="border-warning/30 bg-warning/10 text-warning border-t px-5 py-2 text-[13px]">
            {conn === "unauthorized" ? (
              <>
                Team-Anmeldung fehlt oder ist abgelaufen.{" "}
                <a className="underline underline-offset-2" href="/team/login?next=/present/control">
                  Neu anmelden
                </a>
              </>
            ) : (
              <>Verbindung zum Server unterbrochen. Der Beamer zeigt den letzten Stand weiter; neuer Versuch läuft automatisch …</>
            )}
          </div>
        )}
        {sync.writeError && conn === "live" && (
          <div className="border-danger/30 bg-danger/10 text-danger border-t px-5 py-2 text-[13px]">
            Letzter Befehl wurde nicht gespeichert: {sync.writeError}
          </div>
        )}
        {state?.demo && (
          <div className="border-t border-amber-500/30 bg-amber-500/10 px-5 py-2 text-[13px] text-amber-300">
            Demo-Modus aktiv: Der Beamer zeigt simulierte Teilnehmer und ist deutlich als Demo gekennzeichnet. Echte Teilnehmer
            erscheinen erst nach „Demo beenden“.
          </div>
        )}
      </header>

      <main className="grid gap-4 p-4 lg:grid-cols-[minmax(380px,5fr)_7fr]">
        {/* links: Steuerung */}
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Beamer" aside={<span className="text-muted-foreground text-xs">Tasten wirken hier und auf dem Beamer</span>}>
            <div className="flex flex-col gap-4 p-4">
              <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-muted/60 p-1" role="radiogroup" aria-label="Modus">
                {MODES.map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    role="radio"
                    aria-checked={state?.mode === m.mode}
                    disabled={!state}
                    onClick={() => go({ mode: m.mode })}
                    className={cn(
                      "flex h-12 flex-col items-center justify-center gap-0.5 rounded-md text-[13px] font-medium transition-colors",
                      state?.mode === m.mode ? "bg-brand text-white shadow-sm" : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                    )}
                  >
                    {m.label}
                    <span className={cn("font-mono text-[10px]", state?.mode === m.mode ? "text-white/70" : "text-muted-foreground/70")}>{m.key}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" aria-label="Zurück (←)" disabled={!state} onClick={() => go({ mode: "pitch", slide: Math.max(0, slide - 1) })}>
                  <ChevronLeft />
                </Button>
                <Select value={String(slide)} onValueChange={(v) => go({ mode: "pitch", slide: Number(v) })} disabled={!state}>
                  <SelectTrigger className="min-w-0 flex-1" aria-label="Folie wählen">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PITCH_SLIDES.map((s, i) => (
                      <SelectItem key={s.id} value={String(i)}>
                        {i + 1}. {s.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Weiter (→)"
                  disabled={!state || slide >= PITCH_SLIDE_COUNT - 1}
                  onClick={() => go({ mode: "pitch", slide: Math.min(PITCH_SLIDE_COUNT - 1, slide + 1) })}
                >
                  <ChevronRight />
                </Button>
              </div>
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                <span className="inline-flex items-center gap-1">
                  <Kbd>←</Kbd>
                  <Kbd>→</Kbd> Ablauf
                </span>
                <span>Live-Folie → Einladen → Karte → Abschluss</span>
              </div>
            </div>
          </Panel>

          <Panel
            title="Sprechernotizen"
            aside={
              <span className="text-muted-foreground text-xs tabular-nums">
                Folie seit {clock(slideAt ? now - slideAt : 0)} · geplant ≈ {PITCH_SLIDES[slide]?.durationSec ?? 0} s
              </span>
            }
          >
            <SlideNotes slide={slide} mode={state?.mode ?? "pitch"} className="p-4" />
          </Panel>

          <Panel title="Timer">
            <div className="flex items-center gap-4 p-4">
              <div className="flex flex-col">
                <span className={cn("font-mono text-4xl font-semibold tabular-nums", elapsed > PLANNED_MS && "text-warning")}>{clock(elapsed)}</span>
                <span className="text-muted-foreground text-xs">geplant für das Deck ≈ {clock(PLANNED_MS)}</span>
              </div>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" size="sm" onClick={timer.toggle}>
                  {timer.running ? <Pause /> : <Play />}
                  {timer.running ? "Pause" : "Start"}
                </Button>
                <Button variant="ghost" size="sm" onClick={timer.reset}>
                  <RotateCcw />
                  Zurücksetzen
                </Button>
              </div>
            </div>
          </Panel>
        </div>

        {/* rechts: Live-Lage */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Beigetreten" value={counts?.joined ?? 0} />
            <Stat label="Analysiert" value={counts?.analyzed ?? 0} />
            <Stat label="Passende Ausschreibungen" value={counts?.matches ?? 0} accent />
            <Stat label="Gerade online" value={connected} />
          </div>

          <Panel
            title={`Teilnehmer (${rows.length})`}
            aside={participants.error ? <span className="text-warning text-xs">Liste nicht aktuell: {participants.error}</span> : <span className="text-muted-foreground text-xs">alle 2 s aktualisiert</span>}
          >
            <div className="max-h-[min(52vh,560px)] min-h-40 overflow-auto">
              <ParticipantTable rows={rows} now={now} onExclude={(p, x) => void onExclude(p, x)} />
            </div>
          </Panel>

          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Präsentationssession">
              <div className="flex flex-col gap-3 p-4 text-[13px]">
                <p className="text-muted-foreground leading-relaxed">
                  Vor dem Auftritt eine neue, leere Session anlegen. Der QR-Code auf dem Beamer zeigt dann auf sie.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="brand"
                    size="sm"
                    onClick={() => {
                      setTitle(defaultTitle());
                      setPrepareOpen(true);
                    }}
                  >
                    Neue Präsentation vorbereiten
                  </Button>
                  <Button variant="outline" size="sm" disabled={!ev || ev.status !== "open"} onClick={() => setCloseOpen(true)}>
                    Session schließen
                  </Button>
                </div>
                <div className="border-border/60 mt-1 border-t pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium">Demo-Modus</div>
                      <div className="text-muted-foreground text-xs">Simulierte Teilnehmer, auf dem Beamer als Demo gekennzeichnet</div>
                    </div>
                    <Button
                      variant={state?.demo ? "destructive" : "outline"}
                      size="sm"
                      disabled={!state}
                      onClick={() => go({ demo: !state?.demo })}
                      className={cn(!state?.demo && "border-amber-500/40 text-amber-300 hover:bg-amber-500/10")}
                    >
                      {state?.demo ? "Demo beenden" : "Demo starten"}
                    </Button>
                  </div>
                </div>
              </div>
            </Panel>
            <Panel title="Systemstatus" aside={<span className="text-muted-foreground text-xs">ohne kostenpflichtige Testaufrufe</span>}>
              <SystemPanel
                system={system.data}
                systemError={system.error}
                backend={conn}
                lastOkAt={sync.lastOkAt}
                beamerPresent={sync.beamerPresent}
                eventStatus={ev?.status ?? null}
                now={now}
              />
            </Panel>
          </div>
        </div>
      </main>

      <Dialog open={prepareOpen} onOpenChange={setPrepareOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Neue Präsentation vorbereiten?</DialogTitle>
            <DialogDescription>
              Die aktuelle Session wird geschlossen und archiviert. Die neue Session startet leer, der QR-Code auf dem Beamer
              zeigt sofort auf sie.
            </DialogDescription>
          </DialogHeader>
          <label className="flex flex-col gap-1.5 text-[13px]">
            <span className="text-muted-foreground">Titel</span>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} autoFocus />
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPrepareOpen(false)}>
              Abbrechen
            </Button>
            <Button variant="brand" disabled={busy} onClick={() => void prepare()}>
              {busy ? "Wird vorbereitet …" : "Neue Präsentation vorbereiten"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Session schließen?</DialogTitle>
            <DialogDescription>
              Neue Teilnehmer werden nicht mehr aufgenommen. Bereits beigetretene bleiben in Liste und Karte.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCloseOpen(false)}>
              Abbrechen
            </Button>
            <Button variant="destructive" disabled={busy} onClick={() => void closeEvent()}>
              Session schließen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function defaultTitle() {
  return `Präsentation ${new Date().toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`;
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="bg-card border-border rounded-xl border px-4 py-3">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className={cn("mt-1 text-[28px] leading-none font-semibold tabular-nums", accent && "text-brand-300")}>{formatNumber(value)}</div>
    </div>
  );
}

function ConnectionPill({ conn }: { conn: string }) {
  const map: Record<string, [string, string]> = {
    live: ["Live", "bg-success"],
    connecting: ["Verbinde …", "bg-muted-foreground"],
    reconnecting: ["Wiederverbindung …", "bg-warning"],
    offline: ["Offline", "bg-warning"],
    unauthorized: ["Nicht angemeldet", "bg-danger"],
  };
  const [label, dot] = map[conn] ?? ["–", "bg-muted-foreground"];
  return (
    <span className="inline-flex items-center gap-1.5" role="status">
      <span className={cn("size-2 rounded-full", dot, conn === "live" && "animate-pulse")} />
      {label}
    </span>
  );
}
