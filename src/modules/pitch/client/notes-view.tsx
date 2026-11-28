"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CHANNEL,
  PITCH_SLIDES,
  SLIDE_COUNT,
  TOTAL_DURATION_SEC,
  clampPos,
  formatClock,
  isDeckMessage,
  nextPos,
  plannedUntil,
  prevPos,
  samePos,
  type DeckMessage,
  type DeckPos,
} from "../slides";
import "./notes-view.css";

export type PitchNotesViewProps = {
  /** Aktuelle Folie (0-basiert). Ohne Angabe folgt die Ansicht dem Kanal „foresight-present“. */
  slide?: number;
  /** Aktueller Schritt (optional) */
  step?: number;
  /** Folie gewählt (Liste, Tasten). Ohne Angabe sendet die Ansicht `{type:"slide"}` in den Kanal. */
  onSlideChange?: (slide: number) => void;
  /** Wie onSlideChange, aber mit Schritt (Deck-intern). */
  onNavigate?: (pos: DeckPos) => void;
  /** Schmale Spalte (neben der Bühne in /pitch?notes=1) */
  compact?: boolean;
  /** Pfeiltasten steuern (Standard: nur, wenn die Ansicht selbst dem Kanal folgt) */
  keyboard?: boolean;
};

/** Stoppuhr: Start/Pause/Reset; zählt Sekunden. */
function useStopwatch() {
  const [running, setRunning] = useState(false);
  const [acc, setAcc] = useState(0);
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [running]);
  const elapsed = (acc + (running && since != null ? Math.max(0, now - since) : 0)) / 1000;
  const start = () => {
    if (running) return;
    const t = Date.now();
    setSince(t);
    setNow(t);
    setRunning(true);
  };
  const pause = () => {
    if (!running || since == null) return;
    setAcc((a) => a + (Date.now() - since));
    setSince(null);
    setRunning(false);
  };
  const reset = () => {
    setAcc(0);
    setSince(running ? Date.now() : null);
    setNow(Date.now());
  };
  return { elapsed, running, start, pause, reset };
}

/** Statische Miniatur einer Folie (keine zweite WebGL-Instanz). */
function Thumb({ i, step, label }: { i: number; step?: number; label: string }) {
  const s = PITCH_SLIDES[i];
  return (
    <div className="pn-thumb">
      <div className="pn-thumb-label">{label}</div>
      <div className="pn-thumb-box">
        <span className="pn-thumb-n">{String(i + 1).padStart(2, "0")}</span>
        <span className="pn-thumb-k">{s.title}</span>
        <span className="pn-thumb-h">{s.headline}</span>
        {step != null && s.steps > 1 && (
          <span className="pn-thumb-steps">
            {Array.from({ length: s.steps }, (_, k) => (
              <i key={k} data-on={k <= step} />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Presenter-Ansicht: aktuelle und nächste Folie, Notizen groß, Stoppuhr (Ist vs. Soll), Folienliste.
 * Synchronisiert im selben Browser über BroadcastChannel("foresight-present") mit `{type:"slide", slide}`.
 */
export function PitchNotesView({ slide, step, onSlideChange, onNavigate, compact = false, keyboard }: PitchNotesViewProps) {
  const followChannel = slide === undefined;
  const [remote, setRemote] = useState<DeckPos>({ slide: 0, step: 0 });
  const [linked, setLinked] = useState(false);
  const chanRef = useRef<BroadcastChannel | null>(null);
  const idRef = useRef("");
  const sw = useStopwatch();

  const pos: DeckPos = followChannel ? remote : clampPos({ slide: slide ?? 0, step: step ?? 0 });
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  });

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    idRef.current = Math.random().toString(36).slice(2);
    const ch = new BroadcastChannel(CHANNEL);
    chanRef.current = ch;
    ch.onmessage = (e: MessageEvent<unknown>) => {
      const m = e.data;
      if (!isDeckMessage(m) || (m.from && m.from === idRef.current)) return;
      if (m.type === "slide") {
        setLinked(true);
        setRemote((c) => {
          const n = clampPos({ slide: m.slide, step: m.step ?? 0 });
          return samePos(c, n) ? c : n;
        });
      }
    };
    ch.postMessage({ type: "hello", from: idRef.current } satisfies DeckMessage);
    return () => {
      ch.close();
      chanRef.current = null;
    };
  }, []);

  const navigate = useCallback(
    (p: DeckPos) => {
      const n = clampPos(p);
      if (onNavigate) return onNavigate(n);
      if (onSlideChange) return onSlideChange(n.slide);
      setRemote(n);
      chanRef.current?.postMessage({ type: "slide", slide: n.slide, step: n.step, from: idRef.current } satisfies DeckMessage);
    },
    [onNavigate, onSlideChange],
  );

  const keys = keyboard ?? (followChannel && !onNavigate && !onSlideChange);
  useEffect(() => {
    if (!keys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      const p = posRef.current;
      let handled = true;
      if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "PageDown") navigate(nextPos(p));
      else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp") navigate(prevPos(p));
      else if (k === "Home") navigate({ slide: 0, step: 0 });
      else if (k === "End") navigate({ slide: SLIDE_COUNT - 1, step: 0 });
      else if (k === "s" || k === "S") (sw.running ? sw.pause : sw.start)();
      else handled = false;
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, navigate, sw.running, sw.pause, sw.start]);

  const s = PITCH_SLIDES[pos.slide];
  const nx = nextPos(pos);
  const isEnd = samePos(nx, pos);
  const plan = plannedUntil(pos.slide);
  const delta = sw.elapsed - plan;
  const nextCue = isEnd ? "Ende" : nx.slide === pos.slide ? `Klick: ${s.cues[nx.step] ?? ""}` : `Nächste Folie: ${PITCH_SLIDES[nx.slide].title}`;

  return (
    <div className="pn-root" data-compact={compact}>
      <header className="pn-top">
        <div className="pn-where">
          <span className="pn-n">
            {pos.slide + 1}
            <span>/{SLIDE_COUNT}</span>
          </span>
          <span className="pn-title">{s.title}</span>
          {s.steps > 1 && (
            <span className="pn-step">
              Schritt {pos.step + 1}/{s.steps}
            </span>
          )}
        </div>
        <div className="pn-timer">
          <span className="pn-clock" data-running={sw.running}>
            {formatClock(sw.elapsed)}
          </span>
          <span className="pn-plan" data-over={delta > 15}>
            Soll bis Folienende {formatClock(plan)} · {delta >= 0 ? "+" : "−"}
            {formatClock(delta)} · gesamt {formatClock(TOTAL_DURATION_SEC)}
          </span>
          <span className="pn-buttons">
            {sw.running ? (
              <button type="button" onClick={sw.pause}>
                Pause
              </button>
            ) : (
              <button type="button" onClick={sw.start} data-primary>
                {sw.elapsed > 0 ? "Weiter" : "Start"}
              </button>
            )}
            <button type="button" onClick={sw.reset}>
              Zurücksetzen
            </button>
          </span>
        </div>
      </header>

      <main className="pn-main">
        <section className="pn-notes" aria-label="Sprechernotizen">
          <div className="pn-cue">{s.cues[pos.step]}</div>
          <ul>
            {s.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          {s.sources && (
            <div className="pn-sources">
              <div>Quellen</div>
              {s.sources.map((q) => (
                <a key={q.url} href={q.url} target="_blank" rel="noreferrer">
                  {q.label}
                </a>
              ))}
            </div>
          )}
        </section>
        <aside className="pn-side">
          <Thumb i={pos.slide} step={pos.step} label="Jetzt" />
          {!isEnd ? <Thumb i={nx.slide} step={nx.slide === pos.slide ? nx.step : undefined} label={nextCue} /> : <div className="pn-end">Ende des Decks</div>}
          <nav className="pn-list" aria-label="Folien">
            {PITCH_SLIDES.map((f, i) => (
              <button key={f.id} type="button" data-on={i === pos.slide} onClick={() => navigate({ slide: i, step: 0 })}>
                <span className="pn-list-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="pn-list-t">{f.title}</span>
                <span className="pn-list-d">{formatClock(f.durationSec)}</span>
              </button>
            ))}
          </nav>
        </aside>
      </main>
      {followChannel && !linked && <div className="pn-wait">Warte auf das Deck (/pitch oder /present) …</div>}
    </div>
  );
}
