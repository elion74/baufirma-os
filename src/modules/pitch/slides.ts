/**
 * Ablauf des Pitch-Decks: Titel, Anzahl Unterschritte, Bühne (dunkel/hell) und Sprechernotizen.
 * Gemeinsame Quelle für Deck (/pitch), Presenter-Ansicht (/pitch/notes) und docs/PITCH_SPEAKER_NOTES.md.
 */

export type SlideTheme = "dark" | "light";

export type SlideMeta = {
  id: string;
  title: string;
  /** Anzahl Unterschritte (≥ 1). Schritt 0 ist der Einstieg. */
  steps: number;
  theme: SlideTheme;
  /** Sprechernotiz je Unterschritt (Länge = steps) */
  notes: string[];
};

export const SLIDES: SlideMeta[] = [
  {
    id: "titel",
    title: "Foresight",
    steps: 1,
    theme: "dark",
    notes: [
      "Wir sind Foresight. Öffentliche Bauaufträge sind für viele Unternehmen ein großer Markt, aber schwer zu überblicken. Unsere Frage war einfach: Wie findet ein Bauunternehmen die Ausschreibung, die wirklich zu ihm passt?",
    ],
  },
  {
    id: "problem",
    title: "Problem",
    steps: 2,
    theme: "dark",
    notes: [
      "Jeden Tag erscheinen neue öffentliche Ausschreibungen, europaweit gesammelt im TED-Portal. Jede hat CPV-Codes, Fristen, Lose, Orte und lange Leistungsbeschreibungen.",
      "Für ein mittelständisches Bauunternehmen heißt das: Jemand muss das alles von Hand sichten. Die passenden Ausschreibungen gehen in der Masse unter, oder die Frist ist schon vorbei, wenn man sie findet.",
    ],
  },
  {
    id: "loesung",
    title: "Lösung",
    steps: 2,
    theme: "dark",
    notes: [
      "Foresight dreht das um. Statt dass das Unternehmen die Ausschreibungen durchsucht, prüft Foresight die Ausschreibungen gegen das Unternehmen. Was nicht passt, fällt weg.",
      "Übrig bleiben wenige Ausschreibungen, sortiert nach Passung. Jede mit einem Score, einer Begründung und den Risiken. Die Zahlen hier sind ein Beispiel, die echten kommen gleich live.",
    ],
  },
  {
    id: "ablauf",
    title: "Wie es funktioniert",
    steps: 3,
    theme: "dark",
    notes: [
      "Erstens: Unternehmen verstehen. Name, Website, Standort und Leistungen reichen. Daraus erzeugt Gemini ein strukturiertes Profil, das der Nutzer bestätigt oder korrigiert.",
      "Zweitens: Ausschreibungen analysieren. Wir importieren offene Bauausschreibungen über die offizielle TED Search API. Ein Regelfilter wählt Kandidaten vor, erst dann bewertet die KI die verbleibenden mit Score, Begründung und Risiken.",
      "Drittens: Passende Chancen finden. Die Treffer stehen sortiert in der Liste und auf der Karte. Interessante Chancen übernimmt man mit einem Klick in die Akquise, ein Kanban-Board mit Notizen, Kontakten, Anschreiben und Checkliste.",
    ],
  },
  {
    id: "baustelle",
    title: "Die intelligente Baustelle",
    steps: 5,
    theme: "dark",
    notes: [
      "Das ist unsere Baustellenwelt, das 3D-Modell aus der Übersicht. Jede Zone steht für einen Leistungsbereich. Wichtig: Es ist eine illustrative Miniaturwelt, keine echte Karte.",
      "Ein Hochbau-Unternehmen sieht hier Ausschreibungen für Neubau und Rohbau. Das Beispiel zeigt den passenden CPV-Bereich.",
      "Ein Ingenieurbau-Betrieb sieht dagegen Brücken: Instandsetzung, Neubau, Bauwerksprüfung. Dieselbe Datenbasis, ganz andere Treffer.",
      "Für ein Gleisbau-Unternehmen zählen Gleiserneuerung und Bahnanlagen. In der App leuchten genau die Zonen auf, in denen es Treffer gibt.",
      "Und der Kanalbauer sieht Tiefbau und Kanalsanierung. Das ist der Kern: Jedes Unternehmen bekommt seine eigene Sicht auf denselben Markt.",
    ],
  },
  {
    id: "technik",
    title: "Technologie",
    steps: 2,
    theme: "dark",
    notes: [
      "So läuft es technisch: TED Search API, dann Normalisierung und Duplikatschutz in PostgreSQL. Aus den Firmendaten erzeugt Gemini das Profil. Der Regelfilter reduziert die Kandidaten, Gemini bewertet sie mit Structured Outputs, validiert mit Zod. Am Ende Karte und Akquise.",
      "Der Stack: Next.js mit tRPC, PostgreSQL mit Drizzle, Gemini mit Structured Outputs, MapLibre mit OpenStreetMap und Three.js für die Baustellenwelt. Ein modularer Monolith, selbst hostbar.",
    ],
  },
  {
    id: "demo",
    title: "Live-Demo",
    steps: 1,
    theme: "dark",
    notes: [
      "Jetzt sind Sie dran. Scannen Sie den QR-Code, legen Sie Ihr Unternehmen an und schauen Sie, welche Ausschreibungen Foresight für Sie findet. Mit der Taste L wechsle ich in die Live-Ansicht.",
    ],
  },
  {
    id: "abschluss",
    title: "Abschluss",
    steps: 1,
    theme: "dark",
    notes: [
      "Foresight bringt Unternehmen und Ausschreibungen zusammen, die zueinander passen. Weniger suchen, mehr bauen. Vielen Dank, wir freuen uns auf Ihre Fragen.",
    ],
  },
];

export const SLIDE_COUNT = SLIDES.length;

export type DeckPos = { slide: number; step: number };

export function clampPos(p: DeckPos): DeckPos {
  const slide = Math.max(0, Math.min(SLIDE_COUNT - 1, p.slide));
  const step = Math.max(0, Math.min(SLIDES[slide].steps - 1, p.step));
  return { slide, step };
}

export function nextPos(p: DeckPos): DeckPos {
  if (p.step < SLIDES[p.slide].steps - 1) return { slide: p.slide, step: p.step + 1 };
  if (p.slide < SLIDE_COUNT - 1) return { slide: p.slide + 1, step: 0 };
  return p;
}

/** Zurück: erst Unterschritte, dann vorherige Folie im fertigen Zustand. */
export function prevPos(p: DeckPos): DeckPos {
  if (p.step > 0) return { slide: p.slide, step: p.step - 1 };
  if (p.slide > 0) return { slide: p.slide - 1, step: SLIDES[p.slide - 1].steps - 1 };
  return p;
}

export function parseHash(hash: string): DeckPos | null {
  const m = /^#\/(\d+)(?:\/(\d+))?$/.exec(hash);
  if (!m) return null;
  return clampPos({ slide: Number(m[1]) - 1, step: m[2] ? Number(m[2]) - 1 : 0 });
}

export function toHash(p: DeckPos): string {
  return p.step > 0 ? `#/${p.slide + 1}/${p.step + 1}` : `#/${p.slide + 1}`;
}

export const CHANNEL = "foresight-pitch";
export type DeckMessage =
  | { type: "pos"; pos: DeckPos; from: string }
  | { type: "hello"; from: string }
  | { type: "live"; from: string };
