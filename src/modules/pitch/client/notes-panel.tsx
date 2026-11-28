"use client";

import { useEffect, useState } from "react";
import { SLIDES, SLIDE_COUNT, nextPos, type DeckPos } from "../slides";

function useTimer() {
  const [start, setStart] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);
  const sec = Math.max(0, Math.floor((now - start) / 1000));
  const label = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  return { label, reset: () => setStart(Date.now()) };
}

/** Sprechernotizen – nur im Presenter-Fenster (?notes=1 oder /pitch/notes), nie auf der Bühne. */
export function NotesPanel({ pos, width, standalone = false }: { pos: DeckPos; width?: number; standalone?: boolean }) {
  const timer = useTimer();
  const s = SLIDES[pos.slide];
  const n = nextPos(pos);
  const isLast = n.slide === pos.slide && n.step === pos.step;
  return (
    <aside className="pitch-notes" style={standalone ? { left: 0 } : { width }} aria-label="Sprechernotizen">
      <div className="n-row">
        <span>
          Folie {pos.slide + 1}/{SLIDE_COUNT} · {s.title}
        </span>
        <span>
          Schritt {pos.step + 1}/{s.steps}
        </span>
      </div>
      <div className="n-row" style={{ alignItems: "center" }}>
        <span className="n-timer">{timer.label}</span>
        <button
          type="button"
          onClick={timer.reset}
          tabIndex={-1}
          style={{ background: "transparent", border: "1px solid rgba(236,235,231,0.2)", color: "inherit", borderRadius: 6, padding: "4px 10px", font: "inherit", fontSize: 14, cursor: "pointer" }}
        >
          Zeit zurücksetzen
        </button>
      </div>
      <div>
        <h2>Jetzt</h2>
        <p className="n-cur" style={{ margin: "8px 0 0", fontSize: standalone ? 32 : undefined }}>
          {s.notes[pos.step]}
        </p>
      </div>
      <div>
        <h2>Als Nächstes</h2>
        <p className="n-next" style={{ margin: "8px 0 0" }}>
          {isLast ? "Ende." : `${n.slide !== pos.slide ? `Folie ${n.slide + 1} · ${SLIDES[n.slide].title}: ` : ""}${SLIDES[n.slide].notes[n.step]}`}
        </p>
      </div>
      <div className="n-keys">
        → / Leertaste / PageDown weiter · ← / PageUp zurück · 1–8 springen · Home/End · R Neustart
        <br />F Vollbild · H Fortschritt · L Live-Ansicht (/present) · N Notizfenster
      </div>
    </aside>
  );
}
