/**
 * Illustrative Bekanntmachungen für die Folie „Problem“: echte CPV-Codes (Bauarbeiten, Abteilung 45),
 * fiktive Titel, Orte und Fristen. Deterministisch, damit Screenshots und Durchläufe gleich aussehen.
 */

export type FloodCard = {
  id: number;
  cpv: string;
  title: string;
  lots: string;
  place: string;
  due: string;
  x: number;
  y: number;
  rot: number;
  /** Startpunkt des Einflugs (relativ zur Endposition) */
  fx: number;
  fy: number;
  frot: number;
  /** 0 = erste Welle, 1 = zweite Welle (begräbt die passende) */
  wave: 0 | 1;
  match: boolean;
};

const POOL: [string, string][] = [
  ["45210000", "Neubau Kindertagesstätte"],
  ["45233120", "Fahrbahnerneuerung Ortsdurchfahrt"],
  ["45331000", "Heizungs- und Lüftungsanlage Schule"],
  ["45310000", "Elektroinstallation Verwaltungsgebäude"],
  ["45261000", "Dachsanierung Sporthalle"],
  ["45421000", "Innentüren und Bautischlerarbeiten"],
  ["45442100", "Malerarbeiten Rathaus"],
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
  ["45231000", "Leitungsgraben Breitband"],
  ["45232150", "Hausanschlüsse Trinkwasser"],
  ["45112500", "Erschließung Baugebiet"],
];
const PLACES = ["Bremen", "Dresden", "Kassel", "Trier", "Rostock", "Augsburg", "Kiel", "Erfurt", "Ulm", "Bonn", "Halle", "Passau"];

export const MATCH = { cpv: "45232400", title: "Kanalsanierung Hauptsammler", place: "Regensburg" };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const CARD_W = 360;
export const CARD_H = 150;

const MATCH_X = 960 - CARD_W / 2;
const MATCH_Y = 560;

export const CARDS: FloodCard[] = (() => {
  const r = rng(5);
  const out: FloodCard[] = [];
  const N0 = 40;
  const N1 = 18;
  for (let i = 0; i < N0 + N1; i++) {
    const wave: 0 | 1 = i < N0 ? 0 : 1;
    const match = i === 24;
    let x: number, y: number;
    if (match) [x, y] = [MATCH_X, MATCH_Y];
    else if (wave === 0) {
      const a = r() * Math.PI * 2;
      const d = 0.25 + Math.sqrt(r()) * 0.8;
      x = 960 + Math.cos(a) * d * 820 - CARD_W / 2;
      y = 600 + Math.sin(a) * d * 420 - CARD_H / 2;
    } else {
      // zweite Welle: dicht über der passenden Karte
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r());
      x = MATCH_X + Math.cos(a) * d * 230;
      y = MATCH_Y + Math.sin(a) * d * 120;
    }
    const rot = match ? -3 : (r() - 0.5) * 30;
    const [cpv, title] = match ? [MATCH.cpv, MATCH.title] : POOL[Math.floor(r() * POOL.length)];
    const fa = r() * Math.PI * 2;
    const day = 1 + Math.floor(r() * 28);
    const month = 1 + Math.floor(r() * 3);
    out.push({
      id: i,
      cpv,
      title,
      lots: match ? "1 Los" : `${1 + Math.floor(r() * 4)} Lose`.replace(/^1 Lose$/, "1 Los"),
      place: match ? MATCH.place : PLACES[Math.floor(r() * PLACES.length)],
      due: `Frist ${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.`,
      x,
      y,
      rot,
      fx: Math.cos(fa) * 700,
      fy: -600 - r() * 900,
      frot: (r() - 0.5) * 90,
      wave,
      match,
    });
  }
  return out;
})();

/** Beispiel-Treffer für die Folie „Ergebnis“ (Tiefbaubetrieb aus Regensburg). Alle Werte illustrativ. */
export const RESULTS = [
  { score: 91, title: "Kanalsanierung Hauptsammler", cpv: "45232400", place: "Regensburg", due: "24 Tagen", services: ["Kanalbau", "Tiefbau"] },
  { score: 86, title: "Erneuerung Regenwasserkanal", cpv: "45232130", place: "Straubing", due: "17 Tagen", services: ["Kanalbau"] },
  { score: 78, title: "Erschließung Baugebiet, Los Tiefbau", cpv: "45112500", place: "Kelheim", due: "31 Tagen", services: ["Tiefbau", "Leitungsbau"] },
  { score: 64, title: "Hausanschlüsse Trinkwasser", cpv: "45232150", place: "Landshut", due: "40 Tagen", services: ["Leitungsbau"] },
];
