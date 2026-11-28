"use client";

/**
 * Adapter zwischen Presentation Shell und Pitch-Deck.
 *
 * Das Deck gehört dem Pitch-Bereich (`src/modules/pitch/**`). Sobald dort das neue Deck (Branch hackathon/pitch:
 * `PitchDeck` mit `slide/onSlideChange/controlled/hideChrome/keyboard/joinUrl/qr/onLive`, `PITCH_SLIDES` mit
 * Unterschritten) gemergt ist, ersetzt man in dieser Datei nur den Block „Altes Deck“ durch:
 *
 *   export { PITCH_SLIDES } from "@/modules/pitch/slides";
 *   export const DECK_HANDLES_KEYS = true; // Deck blättert Unterschritte selbst, meldet Folienwechsel
 *   export function DeckView(p: DeckViewProps) {
 *     return <PitchDeck slide={p.slide} onSlideChange={p.onSlideChange} onLive={p.onLive} controlled hideChrome
 *       joinUrl={p.joinUrl} qr={<QrCode text={p.joinUrl} label="QR-Code zur Teilnahme" />} />;
 *   }
 *   export function StandaloneDeck({ notes }: { notes: boolean }) { return <PitchDeck notes={notes} />; }
 *   export const slideOfDeckPos = (p: { slide: number }) => p.slide;
 *
 * Bis dahin wird das bestehende Deck (Folie + Unterschritt, eigener Kanal „foresight-pitch“) über
 * BroadcastChannel gesteuert. Jeder Unterschritt zählt als eigene Folie, damit Shell, Control Room und
 * Notizen mit einem einfachen Folienindex arbeiten.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PitchDeck } from "@/modules/pitch/client/deck";
import { CHANNEL as LEGACY_CHANNEL, SLIDES as LEGACY_SLIDES, toHash, type DeckMessage } from "@/modules/pitch/slides";

/** Notizen: Fließtext (altes Deck) oder Stichpunkte (neues Deck) */
export type PitchSlide = { id: string; title: string; notes: string | string[]; durationSec: number };

/* ───────── Altes Deck ───────── */

const FLAT = LEGACY_SLIDES.flatMap((s, slide) =>
  s.notes.map((notes, step) => ({
    pos: { slide, step },
    meta: {
      id: step === 0 ? s.id : `${s.id}-${step + 1}`,
      title: s.steps > 1 ? `${s.title} (${step + 1}/${s.steps})` : s.title,
      notes,
      // Sprechtempo ≈ 2,3 Wörter/s, mindestens 12 s
      durationSec: Math.max(12, Math.round(notes.split(/\s+/).length / 2.3)),
    } satisfies PitchSlide,
  })),
);

export const PITCH_SLIDES: PitchSlide[] = FLAT.map((f) => f.meta);

/** Altes Deck: Shell wertet alle Tasten aus (Unterschritte sind eigene Folien). */
export const DECK_HANDLES_KEYS: boolean = false;

const posOf = (slide: number) => FLAT[Math.max(0, Math.min(FLAT.length - 1, slide))]!.pos;
const flatOf = (p: { slide: number; step: number }) =>
  Math.max(0, FLAT.findIndex((f) => f.pos.slide === p.slide && f.pos.step === p.step));

export type DeckViewProps = {
  slide: number;
  onSlideChange?: (slide: number) => void;
  /** Deck hat den Übergang zur Live-Ansicht ausgelöst (Folie „live“) */
  onLive?: () => void;
  joinUrl: string;
};

const BRIDGE_ID = "present-shell";

export function DeckView({ slide, onSlideChange, onLive }: DeckViewProps) {
  const chan = useRef<BroadcastChannel | null>(null);
  const slideRef = useRef(slide);
  const cb = useRef({ onSlideChange, onLive });
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    cb.current = { onSlideChange, onLive };
  });

  // Vor dem ersten Effekt des Decks: Hash setzen, damit es direkt auf der richtigen Folie startet
  useLayoutEffect(() => {
    const h = toHash(posOf(slideRef.current));
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${h}`);
  }, [epoch]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(LEGACY_CHANNEL);
    chan.current = ch;
    ch.onmessage = (e: MessageEvent<DeckMessage>) => {
      const m = e.data;
      if (!m || m.from === BRIDGE_ID) return;
      if (m.type === "hello") ch.postMessage({ type: "pos", pos: posOf(slideRef.current), from: BRIDGE_ID } satisfies DeckMessage);
      else if (m.type === "pos") {
        const n = flatOf(m.pos);
        if (n !== slideRef.current) cb.current.onSlideChange?.(n);
      } else if (m.type === "live") {
        cb.current.onLive?.();
        // altes Deck blendet beim Live-Wechsel einen Vorhang ein: neu aufbauen
        window.setTimeout(() => setEpoch((x) => x + 1), 900);
      }
    };
    return () => {
      ch.close();
      chan.current = null;
    };
  }, []);

  useEffect(() => {
    slideRef.current = slide;
    chan.current?.postMessage({ type: "pos", pos: posOf(slide), from: BRIDGE_ID } satisfies DeckMessage);
  }, [slide]);

  return (
    // Keine Maus-Interaktion: Tasten und Klicks steuert ausschließlich die Shell
    <div className="fp-deck" style={{ pointerEvents: "none" }}>
      <PitchDeck key={epoch} />
    </div>
  );
}

/** Folienindex zu einer Position des allein laufenden Decks (für /pitch/notes) */
export const slideOfDeckPos = flatOf;

/** Deck für sich allein (/pitch), unverändert mit eigener Tastatursteuerung */
export function StandaloneDeck({ notes }: { notes: boolean }) {
  return <PitchDeck notes={notes} />;
}

/* ───────── Ende altes Deck ───────── */

export const PITCH_SLIDE_COUNT = PITCH_SLIDES.length;

/** Folie, nach der die Shell in den Modus „invite“ wechselt */
export const LIVE_SLIDE = (() => {
  const i = PITCH_SLIDES.findIndex((s) => s.id === "live" || s.id === "demo");
  return i >= 0 ? i : PITCH_SLIDES.length - 1;
})();
