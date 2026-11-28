# Creative Direction – Foresight

> **v2 nach Plan-Review:**
> - Alle Texte sind Deutsch. Die englischen Kapiteltitel dienen nur als Arbeitstitel.
> - Kapitel 4 endet mit einem **harten Schnitt mit Blueprint-Wipe**. Es gibt keine exakte Kamerapose, die auf die MapLibre-Ansicht abgestimmt ist.
> - Kapitel 3 kann entfallen.
> - Bagger und LKW sind nur Stretch-Ziele.
> - `/present` nutzt ein SVG-Radiallayout statt Force-Graph und zeigt keine Score-Zahlen an den Kanten.
> - Keine Kenney- oder KayKit-Assets, die Szene ist rein prozedural.

## Entscheidung: Hybrid „Absteckung → Baustelle“ (B als Rahmen + A als Herzstück)

Die Recherche (RESEARCH.md) hat Konzept B „Absteckung“ mit 36/40 Punkten bewertet, C „Bautafel“ mit 35/40 und A „Lebende Baustelle“ mit 26/40. Konzept A ist aber das, was du ausdrücklich willst, und es bringt den größten Wow-Effekt. Deshalb kombiniere ich die beiden:

- **B liefert Sprache, Stil und Übergänge.** Die Welt beginnt als Vermessungsplan: Kreidelinien auf dunklem Grund, Magenta-Messpunkte, Mono-Beschriftungen. Dieselbe Sprache trägt später Karte und Dashboard, es gibt also keinen Stilbruch.
- **A ist der Höhepunkt.** An genau einem Messpunkt „materialisiert“ sich die Baustelle, vom Linienplan zum lebendigen, stilisierten 3D-Modell: Kräne, Bagger, LKW, Arbeiter, wachsende Geschosse.
- **C ist der Fallback.** Ein Split-Flap-Ticker mit echten Ausschreibungen dient als Mobile- und Reduced-Motion-Variante. Er ist billig, typografisch und trotzdem besonders.

Die Leitidee: **„Jede Baustelle beginnt als Linie auf einem Plan.“** Foresight sieht die Linie, bevor der Bagger kommt.

## Visuelle Identität

**Palette „Absteckung“.** Die Farben sind an Vermesser-Markierungen angelehnt, nicht an Sicherheitsorange und nicht an SaaS-Blau.

| Token | Hex | Einsatz |
|---|---|---|
| `ink` | #16181A | Text, gefüllte Flächen |
| `ink-2` | #3A3F44 | Sekundärtext |
| `steel` | #6B747C | Achsen, Icons, Rahmen |
| `rule` | #D3CFC6 | 1px-Linien |
| `concrete` | #E7E4DD | Flächen und Panels (Light) |
| `paper` | #F5F3EE | Hintergrund des Dashboards (Light) |
| `night` / `night-2` | #111315 / #1C1F22 | Landing, Beamer, Dark |
| `chalk` | #F2EFE6 | Linien und Text auf night |
| **`mark`** | **#E0137A** (auf Light: #B00E60) | einziger Akzent: Messpunkt, Top-Score, Fokus. Höchstens ca. 5 % der Fläche |

Status:
- **Score:**
  - ≥ 80: mark gefüllt
  - 60–79: ink gefüllt
  - 40–59: steel als Outline
  - < 40: gestrichelt und standardmäßig ausgeblendet
  - `null`: Strich-Platzhalter „nicht bewertet“
- **Frist:**
  - abgelaufen: grau und durchgestrichen
  - ≤ 7 Tage: #C8281E
  - 8–21 Tage: #E8A317 mit ink-Text
  - > 21 Tage: #2E6B4F
  - `null`: „Frist unbekannt“

**Typografie:**
- Barlow Condensed 600/700: Display, Kapitelzahlen, Kennzahlen. Die Schrift ist von Straßenschildern abgeleitet.
- IBM Plex Sans 400/500/600: UI, 14 px Basis.
- IBM Plex Mono: CPV-Codes, TED-IDs, Koordinaten, Fristen und KI-Begründungen, damit sie als „Maschinenbefund“ lesbar sind.
- Tabellarische Ziffern überall.

**Formensprache:**
- Radius 2–4 px. 1px-Linien statt Schatten. Keine Gradients, kein Glass, kein Neon, keine Sparkle-Icons.
- KI-Inhalte erkennt man an einem Mono-Label `ANALYSE · Gemini` plus Quellenangabe, nicht an Zauberstab-Icons.
- Signaturelemente:
  - **Messpunkt-Marker:** magenta Kreuz im Kreis, wie ein Vermesserpunkt.
  - **Koordinaten-Lineal** am Kartenrand und in der Kopfzeile.
  - **Plan-Kopf (Schriftfeld)** wie auf Bauplänen: Projekt, Auftraggeber, Maßstab, Datum. Er dient als Header der Detailansicht.
  - **ScoreRing** als Vermesser-Skala mit Ticks.

**Motion-Prinzip:** Bewegung zeigt Kausalität (Signal → Analyse → Match) und ist nie Deko.
- Easing: `power2.out` für UI (150–250 ms), lineares Scrubbing für die Story.
- Linien werden *gezogen* (`stroke-dashoffset`), Zahlen zählen über Split-Flap oder Tween hoch, Elemente skalieren nie „bouncy“.

## Das 3D-Erlebnis – 4 Kapitel (Landing `/`, Desktop/Beamer)

Technik:
- Fixed `<Canvas>` hinter 4 DOM-Sektionen.
- GSAP ScrollTrigger scrubbt einen `progress`-Ref.
- Die Kamera folgt einem CatmullRom-Spline mit Damping.

| Kapitel | Scroll | Szene | Text (DOM) |
|---|---|---|---|
| **01 Every project starts as a line** | 0–25 % | Nachtblauer Grund. Höhenlinien und Straßen-, Schienen- und Flussachsen werden als Kreidelinien gezogen (Fat Lines). Die Kamera gleitet flach darüber. Ein magenta Messpunkt pulsiert, und ein Mono-Label tippt sich ein: `TED 2026/S 231-xxxxx · Neubau Brücke · Vergabestelle Stadt …` (Werte aus dem Seed) | Headline plus 1 Satz |
| **02 From signal to site** | 25–55 % | Die Kamera stürzt auf den Messpunkt. Aus den Linien extrudiert die Baustelle: Gelände und Schotter, Straße und Gleis bauen sich segmentweise auf. Gebäude wachsen geschossweise (instanzierte Decken, Gerüst eine Etage voraus). Der Kran schwenkt und hebt eine Last, der Bagger gräbt, zwei LKW fahren ein, ca. 60 Arbeiter laufen auf Pfaden. Räumliche Labels hängen an Objekten: Frist, CPV, Auftraggeber | „Öffentliche Ausschreibungen. Bevor sie im Postfach landen.“ |
| **03 Intelligence connects the dots** | 55–80 % | Die Kamera zieht auf. Rund um das Projekt erscheinen 5–8 Firmen-Messpunkte (anonym: Region und Leistung). Magenta Linien ziehen sich vom Projekt zu passenden Firmen, die Dicke entspricht dem Score. Unpassende Firmen bleiben gestrichelt grau. Ein Score-Ring zählt hoch und die Aufschlüsselung erscheint (Leistung 40 / Entfernung 25 / …, „vorläufige Gewichtung“) | Erklärt das Matching ehrlich |
| **04 Your next project** | 80–100 % | Die Kamera kippt auf Pitch 60° und genau die Startpose der MapLibre-Karte. Dann folgt ein Blueprint-Wipe als Crossfade zur echten Karte, deren Score-Säulen aus dem Boden wachsen. CTA: „Unternehmen analysieren“ | CTA zu `/join` |

Weitere Regeln:
- **Ambient-Leben** läuft auch ohne Scroll: Kranzyklus, Baggerzyklus, Worker-Loops. Wird der Canvas unsichtbar, pausiert die Szene.
- **Stil der Szene:** Flache Lambert-Materialien in Beton-, Papier- und Steel-Tönen, Maschinen in ink mit einem einzigen magenta Detail (Kranhaken). Feine Kanten-Linien (EdgesGeometry) über allen Volumina ergeben den „Plan wird real“-Look. Dazu kommen Nebel in night und ein einzelnes Directional Light mit kleiner Shadow-Map nur auf Desktop.
- **Assets:** Primär prozedural. Optional dienen Kenney Car Kit für LKW und KayKit City Builder Bits für die Stadtkulisse (beide CC0), zeitlich auf 30 min begrenzt. Herkunft und Lizenz werden in `public/models/LICENSES.md` dokumentiert.
- **Mobile, Reduced Motion, ohne WebGL:** Statt Story gibt es ein Poster pro Kapitel plus Split-Flap-Ticker. Der QR-Weg (`/join`) lädt nie 3D.

## Dashboard-Charakter

„Leitstand eines Vermessungsbüros“: hell (paper), dicht, ruhig.
- **Liste:** Tabellenzeilen statt Riesen-Karten. ScoreRing, Titel, Auftraggeber, Frist-Pill, Entfernung und Empfehlung.
- **Detail:** Schriftfeld-Kopf, dann Begründung als Mono-Befund, dann Risiken als nummerierte Liste.
- **Karte:** OpenFreeMap positron entsättigt. Nur Tender tragen Farbe.
- **Kanban:** „Bauphasen“-Spalten mit Plan-Nummern (`01 NEU`, `02 PRÜFUNG` …), Karten mit Frist-Kante links.

## Präsentationsmodus `/present` (Beamer, night)

**„Der Plan wächst“:**
- Links ein Force-Graph auf Kreidelinien-Grund. Firmen sind Kreis-Messpunkte, Ausschreibungen Quadrate. Neue Firmen fliegen mit einem gezogenen Strich ein, Matches ziehen magenta Linien mit wandernden Partikeln.
- Rechts:
  - QR
  - Split-Flap-Zähler: Teilnehmer x/10, analysierte Firmen, gefundene Chancen
  - eine Mini-Deutschlandkarte mit Tender-Punkten
- **Spotlight alle 20 s:** Ein Projekt wird hervorgehoben, und man sieht, welche unterschiedlichen Firmen dafür passen. Es zeigt ausschließlich Region und Leistung, keine Namen.
