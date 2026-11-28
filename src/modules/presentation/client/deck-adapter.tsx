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
import { PitchDeck } from "@/modules/pitch/client/deck";
import { PITCH_SLIDES as DECK_SLIDES } from "@/modules/pitch/slides";
import { QrCode } from "./beamer/qr";

/** Notizen: Fließtext oder Stichpunkte */
export type PitchSlide = { id: string; title: string; notes: string | string[]; durationSec: number };

/* ───────── Neues Deck ───────── */

export const PITCH_SLIDES: PitchSlide[] = DECK_SLIDES.map((s) => ({
  id: s.id,
  title: s.title,
  notes: s.notes,
  durationSec: s.durationSec,
}));

/** Deck blättert Unterschritte selbst und meldet nur Folienwechsel */
export const DECK_HANDLES_KEYS: boolean = true;

export type DeckViewProps = {
  slide: number;
  onSlideChange?: (slide: number) => void;
  /** Deck hat den Übergang zur Live-Ansicht ausgelöst (Folie „live“) */
  onLive?: () => void;
  joinUrl: string;
};

export function DeckView({ slide, onSlideChange, onLive, joinUrl }: DeckViewProps) {
  return (
    <PitchDeck
      slide={slide}
      onSlideChange={onSlideChange}
      onLive={onLive}
      controlled
      hideChrome
      joinUrl={joinUrl}
      qr={<QrCode text={joinUrl} label="QR-Code zur Teilnahme" />}
    />
  );
}

/** Folienindex zu einer Position des allein laufenden Decks (für /pitch/notes) */
export const slideOfDeckPos = (p: { slide: number }) => p.slide;

/** Deck für sich allein (/pitch), mit eigener Tastatursteuerung */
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
