"use client";

import { useEffect, useState } from "react";
import { CHANNEL as LEGACY_CHANNEL, type DeckMessage } from "@/modules/pitch/slides";
import { keyToAction } from "../../model/state";
import { LIVE_SLIDE, PITCH_SLIDE_COUNT, slideOfDeckPos } from "../deck-adapter";
import { usePresentationSync, useSource } from "../use-presentation";
import { SlideNotes } from "./slide-notes";

/**
 * /pitch/notes – Sprechernotizen im eigenen Fenster.
 * Folgt der Shell (team.state + BroadcastChannel „foresight-present“) und dem allein laufenden Deck unter /pitch
 * (Kanal „foresight-pitch“). Pfeiltasten steuern die Präsentation.
 */
export function NotesView() {
  const source = useSource();
  const sync = usePresentationSync(source, "notes");
  const [deckSlide, setDeckSlide] = useState<{ slide: number; at: number } | null>(null);
  const [stateAt, setStateAt] = useState(0);
  const state = sync.state;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Zeitpunkt des letzten Shell-Stands
    if (state) setStateAt(Date.now());
  }, [state]);

  // Allein laufendes Deck (/pitch): Folie + Schritt → Folienindex
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(LEGACY_CHANNEL);
    ch.onmessage = (e: MessageEvent<DeckMessage>) => {
      const m = e.data;
      if (m?.type !== "slide" || m.from === "present-shell") return;
      setDeckSlide({ slide: slideOfDeckPos({ slide: m.slide }), at: Date.now() });
    };
    ch.postMessage({ type: "hello", from: "present-notes" } satisfies DeckMessage);
    return () => ch.close();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!state || e.ctrlKey || e.metaKey || e.altKey) return;
      const a = keyToAction(e.key, state, PITCH_SLIDE_COUNT, LIVE_SLIDE);
      if (a?.kind !== "patch") return;
      e.preventDefault();
      sync.command(a.patch);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, sync]);

  const useDeck = deckSlide && deckSlide.at > stateAt;
  const slide = useDeck ? deckSlide.slide : (state?.slide ?? 0);
  const mode = useDeck ? "pitch" : (state?.mode ?? "pitch");

  return (
    <div className="dark bg-background text-foreground fixed inset-0 overflow-auto">
      <div className="mx-auto flex min-h-full max-w-5xl flex-col gap-8 px-10 py-10">
        <header className="text-muted-foreground flex items-center justify-between text-sm">
          <span className="text-foreground font-semibold">Sprechernotizen</span>
          <span>
            {sync.connection === "live" || useDeck ? "verbunden" : sync.connection === "connecting" ? "verbinde …" : "Verbindung unterbrochen – letzter Stand"}
            {" · "}← → steuern
          </span>
        </header>
        <SlideNotes slide={slide} mode={mode} size="lg" />
      </div>
    </div>
  );
}
