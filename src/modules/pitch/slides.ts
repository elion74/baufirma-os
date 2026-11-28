/**
 * Ablauf des Pitch-Decks – gemeinsame Quelle für Deck (/pitch), Presenter-Ansicht (/pitch/notes),
 * Präsentations-Shell (/present, Modus „pitch“) und docs/PITCH_SPEAKER_NOTES.md.
 *
 * Schnittstelle laut docs/HACKATHON_PLAN.md: `PITCH_SLIDES` (id, title, notes, durationSec).
 * Folien sind 0-basiert (wie `presentationState.slide`). Die Folie `live` ist der Übergabepunkt
 * an den Modus „invite“ der Shell.
 *
 * Alle Ausschreibungen, Scores und Firmen auf den Folien sind Beispiele. Zahlen zu TED stammen
 * ausschließlich aus offiziellen Quellen (siehe `sources`).
 */

export type SlideTheme = "dark" | "light";

export type SlideSource = { label: string; url: string };

export type PitchSlide = {
  id: string;
  title: string;
  /** Kernaussage der Folie (Miniatur in der Presenter-Ansicht, Folienliste) */
  headline: string;
  /** Anzahl Klick-Schritte (≥ 1). Schritt 0 ist der Einstieg. */
  steps: number;
  theme: SlideTheme;
  /** Geplante Sprechzeit in Sekunden */
  durationSec: number;
  /** Sprechertext als Stichpunkte (nie auf der Bühne) */
  notes: string[];
  /** Was ein Klick auslöst, je Schritt (Länge = steps) */
  cues: string[];
  /** Belege für Zahlen und Fakten auf der Folie */
  sources?: SlideSource[];
};

export const TED_SOURCES = {
  about: { label: "TED – About TED", url: "https://ted.europa.eu/en/about-ted" },
  commission: {
    label: "EU-Kommission – Tenders Electronic Daily",
    url: "https://single-market-economy.ec.europa.eu/single-market/public-procurement/digital-procurement/tenders-electronic-daily_en",
  },
  api: { label: "TED Developer Docs – Search API", url: "https://docs.ted.europa.eu/api/latest/search.html" },
} as const satisfies Record<string, SlideSource>;

export const PITCH_SLIDES: PitchSlide[] = [
  {
    id: "titel",
    title: "Foresight",
    headline: "Die richtige Ausschreibung. Für das richtige Unternehmen.",
    steps: 1,
    theme: "dark",
    durationSec: 20,
    notes: [
      "Wir sind Foresight.",
      "Öffentliche Bauaufträge: ein riesiger Markt – Hochbau, Straße, Brücke, Gleis, Kanal.",
      "Unsere Frage: Wie findet ein Bauunternehmen die Ausschreibung, die wirklich zu ihm passt?",
    ],
    cues: ["Modell baut sich auf, Titel erscheint"],
  },
  {
    id: "problem",
    title: "Problem",
    headline: "Die passende Ausschreibung geht unter.",
    steps: 2,
    theme: "dark",
    durationSec: 25,
    notes: [
      "Jeden Werktag kommen neue Bekanntmachungen dazu: CPV-Codes, Lose, Fristen, Orte, lange Leistungsbeschreibungen.",
      "Ein mittelständischer Betrieb hat dafür niemanden, der das täglich von Hand sichtet.",
      "Klick: Die passende Ausschreibung geht in der Masse unter – oder die Frist ist vorbei, wenn man sie findet.",
    ],
    cues: ["Bekanntmachungen strömen herein", "„Die passende geht unter.“"],
  },
  {
    id: "ted",
    title: "Datenquelle TED",
    headline: "TED: Europas Ausschreibungen an einem Ort.",
    steps: 2,
    theme: "dark",
    durationSec: 35,
    notes: [
      "TED heißt Tenders Electronic Daily: die Online-Ausgabe des Supplements zum Amtsblatt der EU für öffentliche Aufträge.",
      "Rund 800 000 Bekanntmachungen pro Jahr (Quelle: EU-Kommission), an jedem Werktag über 3 000 (Quelle: ted.europa.eu).",
      "Klick: Wir nutzen die offizielle TED Search API – POST /v3/notices/search, ohne API-Schlüssel.",
      "Unsere Abfrage: Erfüllungsort Deutschland, CPV 45 (Bauarbeiten), veröffentlicht in den letzten 12 Monaten, Angebotsfrist noch offen – neueste zuerst.",
    ],
    cues: ["Strom: Europa → Auftraggeber → Bekanntmachungen → Foresight, Zahlen", "Unsere echte Abfrage filtert den Strom"],
    sources: [TED_SOURCES.about, TED_SOURCES.commission, TED_SOURCES.api],
  },
  {
    id: "unternehmen",
    title: "Das Unternehmen",
    headline: "Fünf Angaben genügen.",
    steps: 2,
    theme: "dark",
    durationSec: 25,
    notes: [
      "Das Unternehmen gibt fünf Dinge an: Name, Standort mit PLZ, Leistungen, Kapazität – und optional die Website.",
      "Die Website ist nur eine Angabe. Wir rufen sie nicht ab.",
      "Klick: Gemini macht daraus ein strukturiertes Profil – Zusammenfassung, Leistungen, Spezialisierungen, Regionen, Kapazität.",
      "Wichtig: Nichts wird erfunden. Was fehlt, steht ausdrücklich unter „unbekannt“. Der Nutzer bestätigt oder korrigiert.",
    ],
    cues: ["Profil setzt sich aus den Feldern zusammen", "Gemini-Profil mit „unbekannt“-Liste"],
  },
  {
    id: "pipeline",
    title: "Verarbeitung",
    headline: "Von der Bekanntmachung zur Geschäftschance.",
    steps: 3,
    theme: "dark",
    durationSec: 50,
    notes: [
      "Zwei Ströme: oben die Ausschreibungen – TED-API, die 100 neuesten Bekanntmachungen, Import mit Normalisierung und Duplikatschutz über die Publikationsnummer, gespeichert in PostgreSQL. Neu importiert wird nur, wenn der Bestand leer oder älter als sechs Stunden ist. Ort ist der Mittelpunkt der NUTS-Region, keine exakte Baustelle.",
      "Unten das Unternehmen – fünf Angaben, daraus das Gemini-Profil. Der Standort wird offline aus PLZ und Ort bestimmt.",
      "Klick: Beide treffen sich im Vorfilter, ganz ohne KI: passende Baukategorie, gemeinsame Wortstämme, Entfernung bis 50, 150 oder 300 km, Bonus für Bauleistungen, Abzug bei Frist unter drei Tagen. Aus bis zu 200 offenen Ausschreibungen bleiben die besten zehn.",
      "Klick: Erst diese bewertet Gemini, jede Ausschreibung einzeln – mit festen Gewichten im Prompt: Leistungen 40, Entfernung 25, Technik 20, Kapazität 10, Frist 5 Prozent.",
      "Heraus kommt strukturiertes JSON – Score, Begründung, passende Leistungen, Risiken, Empfehlung –, mit Zod geprüft und gespeichert. Ab 60 gilt ein Treffer als passend, ab 80 als sehr passend. Daraus wird eine Chance in der Akquise.",
    ],
    cues: ["Datenfluss läuft: TED und Unternehmen", "Fokus Vorfilter: 200 → 10", "Fokus Gemini-Bewertung: Gewichte → Score"],
  },
  {
    id: "stack",
    title: "Technik",
    headline: "Ein System. Klare Rollen.",
    steps: 1,
    theme: "dark",
    durationSec: 30,
    notes: [
      "Ein modularer Monolith mit Next.js und React. Browser und Server sprechen typsicher über tRPC.",
      "PostgreSQL mit Drizzle hält Ausschreibungen, Profile und Treffer.",
      "Nach außen nur zwei Dienste: die TED Search API und Gemini.",
      "Im Browser: Three.js mit React Three Fiber für die 3D-Übersicht, MapLibre für die Karte.",
      "Betrieb: Docker Compose mit App, Datenbank und Migration, davor Caddy mit HTTPS.",
    ],
    cues: ["Architektur baut sich auf, Daten fließen"],
  },
  {
    id: "ergebnis",
    title: "Ergebnis",
    headline: "Wenige Treffer. Die richtigen.",
    steps: 2,
    theme: "dark",
    durationSec: 30,
    notes: [
      "Am Ende steht keine Liste mit hunderten Einträgen, sondern wenige Treffer – sortiert nach Score, mit Begründung und Risiken.",
      "Die Zahlen hier sind ein Beispiel für unseren Tiefbaubetrieb. Echte Ergebnisse sehen Sie gleich live.",
      "Klick: Die 3D-Übersicht der App zeigt, in welchen Leistungsbereichen es Treffer gibt. Es ist eine illustrative Miniaturwelt, keine Landkarte.",
    ],
    cues: ["Trefferliste erscheint", "3D-Übersicht fährt auf Tiefbau & Kanal"],
  },
  {
    id: "live",
    title: "Live",
    headline: "Jetzt ausprobieren.",
    steps: 1,
    theme: "dark",
    durationSec: 60,
    notes: [
      "Jetzt sind Sie dran: QR-Code scannen, Unternehmen anlegen, Treffer sehen.",
      "Kurz warten, bis die ersten Teilnehmer drin sind.",
      "Weiter: Übergabe an die Live-Ansicht (Modus „Einladung“ der Präsentation).",
    ],
    cues: ["QR-Code und Aufforderung"],
  },
  {
    id: "zukunft",
    title: "Ausblick",
    headline: "Heute umgesetzt. Als Nächstes möglich.",
    steps: 2,
    theme: "dark",
    durationSec: 20,
    notes: [
      "Links steht, was heute läuft – alles haben Sie eben live gesehen.",
      "Klick: Rechts, was als Nächstes möglich ist. Das sind Ideen, noch nicht gebaut.",
    ],
    cues: ["Heute umgesetzt", "Als Nächstes möglich"],
  },
  {
    id: "abschluss",
    title: "Abschluss",
    headline: "Weniger suchen. Mehr bauen.",
    steps: 1,
    theme: "dark",
    durationSec: 15,
    notes: ["Foresight bringt Unternehmen und Ausschreibungen zusammen, die zueinander passen.", "Weniger suchen, mehr bauen. Vielen Dank – wir freuen uns auf Ihre Fragen."],
    cues: ["Modell und Kernaussage"],
  },
];

/** Kompatibilität mit älteren Importen */
export const SLIDES = PITCH_SLIDES;
export type SlideMeta = PitchSlide;

export const SLIDE_COUNT = PITCH_SLIDES.length;
export const LIVE_SLIDE = PITCH_SLIDES.findIndex((s) => s.id === "live");
export const TOTAL_DURATION_SEC = PITCH_SLIDES.reduce((a, s) => a + s.durationSec, 0);

export function slideIndex(id: string): number {
  return PITCH_SLIDES.findIndex((s) => s.id === id);
}

export type DeckPos = { slide: number; step: number };

export function clampSlide(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(SLIDE_COUNT - 1, Math.trunc(n)));
}

export function clampPos(p: DeckPos): DeckPos {
  const slide = clampSlide(p.slide);
  const step = Math.max(0, Math.min(PITCH_SLIDES[slide].steps - 1, Number.isFinite(p.step) ? Math.trunc(p.step) : 0));
  return { slide, step };
}

export function nextPos(p: DeckPos): DeckPos {
  if (p.step < PITCH_SLIDES[p.slide].steps - 1) return { slide: p.slide, step: p.step + 1 };
  if (p.slide < SLIDE_COUNT - 1) return { slide: p.slide + 1, step: 0 };
  return p;
}

/** Zurück: erst Unterschritte, dann vorherige Folie im fertigen Zustand. */
export function prevPos(p: DeckPos): DeckPos {
  if (p.step > 0) return { slide: p.slide, step: p.step - 1 };
  if (p.slide > 0) return { slide: p.slide - 1, step: PITCH_SLIDES[p.slide - 1].steps - 1 };
  return p;
}

export function samePos(a: DeckPos, b: DeckPos): boolean {
  return a.slide === b.slide && a.step === b.step;
}

/** `#/5` → Folie 5 (1-basiert in der URL), `#/5/2` → zweiter Schritt. */
export function parseHash(hash: string): DeckPos | null {
  const m = /^#\/(\d+)(?:\/(\d+))?$/.exec(hash);
  if (!m) return null;
  return clampPos({ slide: Number(m[1]) - 1, step: m[2] ? Number(m[2]) - 1 : 0 });
}

export function toHash(p: DeckPos): string {
  return p.step > 0 ? `#/${p.slide + 1}/${p.step + 1}` : `#/${p.slide + 1}`;
}

/** Sollzeit (Sekunden) bis zum Ende von Folie n (0-basiert). */
export function plannedUntil(n: number): number {
  return PITCH_SLIDES.slice(0, clampSlide(n) + 1).reduce((a, s) => a + s.durationSec, 0);
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(Math.abs(sec)));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/* ───────── Synchronisierung im selben Browser ───────── */

/** Gemeinsamer Kanal mit der Präsentations-Shell (/present). */
export const CHANNEL = "foresight-present";

/**
 * Nachrichten im Kanal. `slide` ist der Vertrag mit der Shell; `step`/`from` sind optional
 * (die Shell darf sie weglassen). `hello` fragt den aktuellen Stand ab.
 */
export type DeckMessage =
  | { type: "slide"; slide: number; step?: number; from?: string }
  | { type: "hello"; from?: string }
  | { type: "live"; from?: string };

export function isDeckMessage(m: unknown): m is DeckMessage {
  if (!m || typeof m !== "object") return false;
  const t = (m as { type?: unknown }).type;
  if (t === "slide") return typeof (m as { slide?: unknown }).slide === "number";
  return t === "hello" || t === "live";
}
