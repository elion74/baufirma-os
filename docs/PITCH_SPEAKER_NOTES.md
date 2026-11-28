# Pitch – Sprechernotizen

Quelle der Wahrheit ist `src/modules/pitch/slides.ts` (`PITCH_SLIDES`); diese Datei spiegelt sie. Die Notizen erscheinen in
der Presenter-Ansicht (`/pitch/notes`, Taste `N`, oder `/pitch?notes=1`), nie auf der Bühne.

Alle Ausschreibungen, Scores und Firmen auf den Folien sind **Beispiele**. Echte Daten zeigt erst die Live-Demo.
Geplante Gesamtzeit: 05:10 Minuten.

## 01 Foresight · 00:20

**Kernaussage:** Die richtige Ausschreibung. Für das richtige Unternehmen.

**Klicks:** Einstieg: Modell baut sich auf, Titel erscheint

- Wir sind Foresight.
- Öffentliche Bauaufträge: ein riesiger Markt – Hochbau, Straße, Brücke, Gleis, Kanal.
- Unsere Frage: Wie findet ein Bauunternehmen die Ausschreibung, die wirklich zu ihm passt?

## 02 Problem · 00:25

**Kernaussage:** Die passende Ausschreibung geht unter.

**Klicks:** Einstieg: Bekanntmachungen strömen herein · Klick 1: „Die passende geht unter.“

- Jeden Werktag kommen neue Bekanntmachungen dazu: CPV-Codes, Lose, Fristen, Orte, lange Leistungsbeschreibungen.
- Ein mittelständischer Betrieb hat dafür niemanden, der das täglich von Hand sichtet.
- Klick: Die passende Ausschreibung geht in der Masse unter – oder die Frist ist vorbei, wenn man sie findet.

## 03 Datenquelle TED · 00:35

**Kernaussage:** TED: Europas Ausschreibungen an einem Ort.

**Klicks:** Einstieg: Strom: Europa → Auftraggeber → Bekanntmachungen → Foresight, Zahlen · Klick 1: Unsere echte Abfrage filtert den Strom

- TED heißt Tenders Electronic Daily: die Online-Ausgabe des Supplements zum Amtsblatt der EU für öffentliche Aufträge.
- Rund 800 000 Bekanntmachungen pro Jahr (Quelle: EU-Kommission), an jedem Werktag über 3 000 (Quelle: ted.europa.eu).
- Klick: Wir nutzen die offizielle TED Search API – POST /v3/notices/search, ohne API-Schlüssel.
- Unsere Abfrage: Erfüllungsort Deutschland, CPV 45 (Bauarbeiten), veröffentlicht in den letzten 12 Monaten, Angebotsfrist noch offen – neueste zuerst.

Quellen:
- [TED – About TED](https://ted.europa.eu/en/about-ted)
- [EU-Kommission – Tenders Electronic Daily](https://single-market-economy.ec.europa.eu/single-market/public-procurement/digital-procurement/tenders-electronic-daily_en)
- [TED Developer Docs – Search API](https://docs.ted.europa.eu/api/latest/search.html)

## 04 Das Unternehmen · 00:25

**Kernaussage:** Fünf Angaben genügen.

**Klicks:** Einstieg: Profil setzt sich aus den Feldern zusammen · Klick 1: Gemini-Profil mit „unbekannt“-Liste

- Das Unternehmen gibt fünf Dinge an: Name, Standort mit PLZ, Leistungen, Kapazität – und optional die Website.
- Die Website ist nur eine Angabe. Wir rufen sie nicht ab.
- Klick: Gemini macht daraus ein strukturiertes Profil – Zusammenfassung, Leistungen, Spezialisierungen, Regionen, Kapazität.
- Wichtig: Nichts wird erfunden. Was fehlt, steht ausdrücklich unter „unbekannt“. Der Nutzer bestätigt oder korrigiert.

## 05 Verarbeitung · 00:50

**Kernaussage:** Von der Bekanntmachung zur Geschäftschance.

**Klicks:** Einstieg: Datenfluss läuft: TED und Unternehmen · Klick 1: Fokus Vorfilter: 200 → 10 · Klick 2: Fokus Gemini-Bewertung: Gewichte → Score

- Zwei Ströme: oben die Ausschreibungen – TED-API, die 100 neuesten Bekanntmachungen, Import mit Normalisierung und Duplikatschutz über die Publikationsnummer, gespeichert in PostgreSQL. Neu importiert wird nur, wenn der Bestand leer oder älter als sechs Stunden ist. Ort ist der Mittelpunkt der NUTS-Region, keine exakte Baustelle.
- Unten das Unternehmen – fünf Angaben, daraus das Gemini-Profil. Der Standort wird offline aus PLZ und Ort bestimmt.
- Klick: Beide treffen sich im Vorfilter, ganz ohne KI: passende Baukategorie, gemeinsame Wortstämme, Entfernung bis 50, 150 oder 300 km, Bonus für Bauleistungen, Abzug bei Frist unter drei Tagen. Aus bis zu 200 offenen Ausschreibungen bleiben die besten zehn.
- Klick: Erst diese bewertet Gemini, jede Ausschreibung einzeln – mit festen Gewichten im Prompt: Leistungen 40, Entfernung 25, Technik 20, Kapazität 10, Frist 5 Prozent.
- Heraus kommt strukturiertes JSON – Score, Begründung, passende Leistungen, Risiken, Empfehlung –, mit Zod geprüft und gespeichert. Ab 60 gilt ein Treffer als passend, ab 80 als sehr passend. Daraus wird eine Chance in der Akquise.

## 06 Technik · 00:30

**Kernaussage:** Ein System. Klare Rollen.

**Klicks:** Einstieg: Architektur baut sich auf, Daten fließen

- Ein modularer Monolith mit Next.js und React. Browser und Server sprechen typsicher über tRPC.
- PostgreSQL mit Drizzle hält Ausschreibungen, Profile und Treffer.
- Nach außen nur zwei Dienste: die TED Search API und Gemini.
- Im Browser: Three.js mit React Three Fiber für die 3D-Übersicht, MapLibre für die Karte.
- Betrieb: Docker Compose mit App, Datenbank und Migration, davor Caddy mit HTTPS.

## 07 Ergebnis · 00:30

**Kernaussage:** Wenige Treffer. Die richtigen.

**Klicks:** Einstieg: Trefferliste erscheint · Klick 1: 3D-Übersicht fährt auf Tiefbau & Kanal

- Am Ende steht keine Liste mit hunderten Einträgen, sondern wenige Treffer – sortiert nach Score, mit Begründung und Risiken.
- Die Zahlen hier sind ein Beispiel für unseren Tiefbaubetrieb. Echte Ergebnisse sehen Sie gleich live.
- Klick: Die 3D-Übersicht der App zeigt, in welchen Leistungsbereichen es Treffer gibt. Es ist eine illustrative Miniaturwelt, keine Landkarte.

## 08 Live · 01:00

**Kernaussage:** Jetzt ausprobieren.

**Klicks:** Einstieg: QR-Code und Aufforderung

- Jetzt sind Sie dran: QR-Code scannen, Unternehmen anlegen, Treffer sehen.
- Kurz warten, bis die ersten Teilnehmer drin sind.
- Weiter: Übergabe an die Live-Ansicht (Modus „Einladung“ der Präsentation).

## 09 Ausblick · 00:20

**Kernaussage:** Heute umgesetzt. Als Nächstes möglich.

**Klicks:** Einstieg: Heute umgesetzt · Klick 1: Als Nächstes möglich

- Links steht, was heute läuft – alles haben Sie eben live gesehen.
- Klick: Rechts, was als Nächstes möglich ist. Das sind Ideen, noch nicht gebaut.

## 10 Abschluss · 00:15

**Kernaussage:** Weniger suchen. Mehr bauen.

**Klicks:** Einstieg: Modell und Kernaussage

- Foresight bringt Unternehmen und Ausschreibungen zusammen, die zueinander passen.
- Weniger suchen, mehr bauen. Vielen Dank – wir freuen uns auf Ihre Fragen.
