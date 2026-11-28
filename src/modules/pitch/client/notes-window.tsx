"use client";

import { useEffect, useRef, useState } from "react";
import { CHANNEL, SLIDE_COUNT, clampPos, nextPos, prevPos, type DeckMessage, type DeckPos } from "../slides";
import { NotesPanel } from "./notes-panel";
import "./pitch.css";

/** /pitch/notes – folgt dem Deck per BroadcastChannel und kann es steuern. */
export function NotesWindow() {
  const [pos, setPos] = useState<DeckPos>({ slide: 0, step: 0 });
  const [linked, setLinked] = useState(false);
  const chanRef = useRef<BroadcastChannel | null>(null);
  const idRef = useRef("");
  const localRef = useRef(false);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    idRef.current = Math.random().toString(36).slice(2);
    const ch = new BroadcastChannel(CHANNEL);
    chanRef.current = ch;
    ch.onmessage = (e: MessageEvent<DeckMessage>) => {
      const m = e.data;
      if (!m || m.from === idRef.current) return;
      if (m.type === "pos") {
        setLinked(true);
        setPos(clampPos(m.pos));
      }
    };
    ch.postMessage({ type: "hello", from: idRef.current } satisfies DeckMessage);
    return () => ch.close();
  }, []);

  useEffect(() => {
    // nur eigene Navigation senden (nicht Initialzustand, nicht Fremdzustand)
    if (!localRef.current) return;
    localRef.current = false;
    chanRef.current?.postMessage({ type: "pos", pos, from: idRef.current } satisfies DeckMessage);
  }, [pos]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      let handled = true;
      localRef.current = true;
      if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "PageDown" || k === "Enter") setPos((p) => nextPos(p));
      else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") setPos((p) => prevPos(p));
      else if (k === "Home" || k === "r" || k === "R") setPos({ slide: 0, step: 0 });
      else if (k === "End") setPos({ slide: SLIDE_COUNT - 1, step: 0 });
      else if (/^[1-9]$/.test(k) && Number(k) <= SLIDE_COUNT) setPos({ slide: Number(k) - 1, step: 0 });
      else if (k === "l" || k === "L") chanRef.current?.postMessage({ type: "live", from: idRef.current } satisfies DeckMessage);
      else handled = false;
      if (handled) e.preventDefault();
      else localRef.current = false;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="pitch-root" style={{ userSelect: "text" }}>
      <NotesPanel pos={pos} standalone />
      {!linked && (
        <div style={{ position: "absolute", right: 24, bottom: 20, fontSize: 14, color: "var(--p-dim)" }}>Warte auf das Deck unter /pitch …</div>
      )}
    </div>
  );
}
