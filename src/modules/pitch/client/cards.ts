/**
 * Illustrative Ausschreibungs-Karten für Folie 02/03 (echte CPV-Codes, fiktive Titel und Fristen).
 * Deterministisch, damit Folie 02 (Endzustand) und Folie 03 (Startzustand) deckungsgleich sind.
 */

export type PileCard = {
  id: number;
  cpv: string;
  title: string;
  meta: string;
  x: number;
  y: number;
  rot: number;
  /** Startpunkt des Einflugs */
  fx: number;
  fy: number;
  frot: number;
  /** 0 = erste Welle, 1 = zweite Welle (Folie 02 / Schritt 2) */
  wave: 0 | 1;
  /** Index in der Trefferliste (Folie 03) oder -1 */
  rank: number;
};

const POOL: [string, string][] = [
  ["45210000", "Neubau Kindertagesstätte"],
  ["45233120", "Fahrbahnerneuerung Ortsdurchfahrt"],
  ["45331000", "Heizungs- und Lüftungsanlage Schule"],
  ["45310000", "Elektroinstallation Verwaltungsgebäude"],
  ["45261000", "Dachsanierung Sporthalle"],
  ["45421000", "Innentüren und Bautischlerarbeiten"],
  ["45442100", "Malerarbeiten Rathaus"],
  ["71000000", "Objektplanung Feuerwache"],
  ["45111000", "Abbruch Lagerhalle"],
  ["45443000", "Fassadenarbeiten Wohnanlage"],
  ["45262300", "Betonarbeiten Parkhaus"],
  ["45453000", "Sanierung Hallenbad"],
  ["45221100", "Instandsetzung Brückenbauwerk"],
  ["45234100", "Gleiserneuerung Stadtbahn"],
  ["45432100", "Bodenbelagsarbeiten Gymnasium"],
  ["45330000", "Sanitärinstallation Klinik"],
  ["45212000", "Erweiterung Mehrzweckhalle"],
  ["45233140", "Radweg entlang Landesstraße"],
  ["45351000", "Kältetechnik Rechenzentrum"],
  ["45410000", "Putzarbeiten Altbau"],
  ["45232400", "Kanalsanierung Hauptsammler"],
  ["45232130", "Erneuerung Regenwasserkanal"],
  ["45112500", "Erschließung Baugebiet, Los Tiefbau"],
  ["45231000", "Leitungsgraben Breitband"],
  ["45232150", "Hausanschlüsse Trinkwasser"],
];

/** Die fünf „passenden“ Ausschreibungen (Beispiel: Kanal- und Tiefbaubetrieb) */
export const MATCHES = [
  { cpv: "45232400", title: "Kanalsanierung Hauptsammler", score: 91, due: "Frist in 24 Tagen" },
  { cpv: "45232130", title: "Erneuerung Regenwasserkanal", score: 86, due: "Frist in 17 Tagen" },
  { cpv: "45112500", title: "Erschließung Baugebiet, Los Tiefbau", score: 78, due: "Frist in 31 Tagen" },
  { cpv: "45231000", title: "Leitungsgraben Breitband", score: 71, due: "Frist in 12 Tagen" },
  { cpv: "45232150", title: "Hausanschlüsse Trinkwasser", score: 64, due: "Frist in 40 Tagen" },
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const CARD_W = 340;
export const CARD_H = 128;

const months = ["01.", "02.", "03."];

export const PILE: PileCard[] = (() => {
  const r = rng(7);
  const out: PileCard[] = [];
  const n = 52;
  // Positionen der Treffer im Stapel (unter späteren Karten verdeckt)
  const matchIdx = new Map<number, number>([
    [6, 0],
    [13, 1],
    [19, 2],
    [24, 3],
    [29, 4],
  ]);
  let poolI = 0;
  for (let i = 0; i < n; i++) {
    const rank = matchIdx.get(i) ?? -1;
    let cpv: string, title: string;
    if (rank >= 0) {
      cpv = MATCHES[rank].cpv;
      title = MATCHES[rank].title;
    } else {
      [cpv, title] = POOL[poolI % 20];
      poolI++;
    }
    // Stapel: ellipsenförmig, zur Mitte dichter
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const x = 1060 + Math.cos(a) * d * 640 - CARD_W / 2;
    const y = 640 + Math.sin(a) * d * 250 - CARD_H / 2;
    const rot = (r() - 0.5) * 34;
    // Einflug von außerhalb der Bühne
    const fa = a + (r() - 0.5) * 1.2;
    const fx = 960 + Math.cos(fa) * 1500 - CARD_W / 2;
    const fy = 540 + Math.sin(fa) * 1000 - CARD_H / 2;
    const day = 1 + Math.floor(r() * 28);
    out.push({
      id: i,
      cpv,
      title,
      meta: `Frist ${String(day).padStart(2, "0")}.${months[i % 3]}`,
      x,
      y,
      rot,
      fx,
      fy,
      frot: rot + (r() - 0.5) * 120,
      wave: i < 34 ? 0 : 1,
      rank,
    });
  }
  return out;
})();

/** Zielposition der Treffer in der Rangliste (Folie 03) */
export const LIST = { x: 820, y: 220, w: 980, h: 124, gap: 14 };
