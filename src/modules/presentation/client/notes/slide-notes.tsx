"use client";

import { cn } from "@/shared/lib/utils";
import { LIVE_SLIDE, PITCH_SLIDES, PITCH_SLIDE_COUNT } from "../deck-adapter";

/**
 * Aktuelle und nächste Folie mit Sprechernotizen (aus PITCH_SLIDES).
 * Später durch `PitchNotesView` des Pitch-Bereichs ersetzbar – Eingabe bleibt der Folienindex.
 */
export function SlideNotes({ slide, mode, size = "md", className }: { slide: number; mode: string; size?: "md" | "lg"; className?: string }) {
  const cur = PITCH_SLIDES[slide];
  const next = PITCH_SLIDES[slide + 1];
  const atLive = slide === LIVE_SLIDE;
  const lg = size === "lg";
  return (
    <div className={cn("flex min-h-0 flex-col gap-5", className)}>
      <section className="min-h-0">
        <div className="text-muted-foreground flex items-baseline justify-between gap-3 text-xs font-medium tracking-wide uppercase">
          <span>
            Jetzt · Folie {slide + 1}/{PITCH_SLIDE_COUNT}
            {mode !== "pitch" && <span className="text-brand-300"> · Beamer zeigt {MODE_LABEL[mode] ?? mode}</span>}
          </span>
          {cur && <span className="tabular-nums">≈ {cur.durationSec} s</span>}
        </div>
        <h3 className={cn("mt-1.5 font-semibold tracking-tight", lg ? "text-3xl" : "text-lg")}>{cur?.title ?? "–"}</h3>
        <p className={cn("text-foreground/90 mt-2 leading-relaxed whitespace-pre-line", lg ? "text-[28px] leading-[1.45]" : "text-[15px]")}>
          {notesText(cur?.notes)}
        </p>
      </section>
      <section className="border-border/70 border-t pt-4">
        <div className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Als Nächstes</div>
        {atLive ? (
          <p className={cn("mt-1.5", lg ? "text-2xl" : "text-[15px]")}>
            <span className="font-medium">Einladen</span>
            <span className="text-muted-foreground"> – QR-Code auf dem Beamer, danach die Live-Karte.</span>
          </p>
        ) : next ? (
          <p className={cn("text-muted-foreground mt-1.5 leading-relaxed", lg ? "text-2xl" : "text-[15px]")}>
            <span className="text-foreground font-medium">{next.title}: </span>
            {notesText(next.notes)}
          </p>
        ) : (
          <p className="text-muted-foreground mt-1.5 text-[15px]">Ende des Decks. Abschluss mit E.</p>
        )}
      </section>
    </div>
  );
}

const notesText = (n: string | string[] | undefined) => (Array.isArray(n) ? n.map((x) => `• ${x}`).join("\n") : (n ?? ""));

export const MODE_LABEL: Record<string, string> = {
  pitch: "Pitch",
  invite: "Einladen",
  map: "Karte",
  closing: "Abschluss",
};
