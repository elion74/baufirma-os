# Foresight – Creative Research

Stand: 2026-11-28 · Scope: Landingpage (experimentell) + Dashboard (nüchternes Intelligence-Tool).
Legende Zugriff: **ja** = Seite selbst abgerufen · **Snippet** = nur Suchergebnis · **fehlgeschlagen** = Abruf ging nicht.

## 1. Referenzen

| # | Referenz | URL | Zugriff | Prinzip zum Übernehmen (nicht kopieren) |
|---|---|---|---|---|
| 1 | Orano (Immersive Garden), Awwwards SOTM | https://www.awwwards.com/orano-from-immersive-garden-wins-site-of-the-month-novemeber.html | ja | Nur Kanten statt Flächen (eigene `LineSegments`, Rechtecke statt Dreiecke): ein starker, billiger Stil. Ein Terrain aus mehreren Blickwinkeln wiederverwenden. Auf Mobile weniger Mesh-Detail, SMAA nur bei DPR < 2. Insgesamt 30 Modelle, ca. 900 KB gzip. |
| 2 | Sculpting Harmony (Resn × Getty), Awwwards SOTM | https://www.awwwards.com/sculpting-harmony-wins-site-of-the-month-november-2023.html | ja | GSAP-Timelines und ScrollTrigger takten die Story. Kamerapfade werden vorab in einem 3D-Prototyp geplant (7 virtuelle Kameras). Lehre zur Performance: WebCodecs-Video-Scrubbing kostete zu viel Speicher, daher Fallback auf einfaches Video. |
| 3 | Likova (Videinfra), Awwwards SOTD | https://videinfra.com/work/likova | ja | Interaktiver 3D-Lageplan statt flachem Diagramm. Zwei Suchmodi: visuell browsen und parametrischer Filter. Das passt direkt zu Karte + Filterleiste. |
| 4 | Der Baukasten – „On-scroll 3D animation" (Awwwards Element) | https://www.awwwards.com/inspiration/on-scroll-3d-animation-der-baukasten | ja (nur Tags) | Baukasten-Metapher: Elemente setzen sich beim Scrollen zusammen (three.js, 3D scroll, cards). |
| 5 | Bartlett School of Architecture SS20 (Hello Monday) | https://www.awwwards.com/inspiration/the-bartlett-school-of-architecture-projects | ja (nur Tags) | Architektur-Showcase mit ungewöhnlicher 3D-Navigation (threejs, canvas). Die Navigation selbst ist Teil der Inszenierung. |
| 6 | three.js `webgl_instancing_performance` / `_dynamic` / `_scatter` | https://threejs.org/examples/#webgl_instancing_performance | ja (Index via files.json) | Hunderte Kräne, Container und Pins als **ein** InstancedMesh. Pflicht für Mobile. |
| 7 | three.js `webgl_lines_fat`, `webgl_lines_fat_wireframe` | https://threejs.org/examples/#webgl_lines_fat | ja (Index) | Breite Linien für Absteck- und Blueprint-Look mit konstanter Pixelbreite. |
| 8 | three.js `webgl_postprocessing_outline` / `_sobel` / `_gtao` | https://threejs.org/examples/#webgl_postprocessing_gtao | ja (Index) | Sobel- oder Outline-Kanten ergeben einen Plan-Look. GTAO liefert weiche Bodenhaftung ohne teure Schatten. Auf Mobile abschalten. |
| 9 | three.js `webgl_shadowmap_vsm`, `webgl_geometry_extrude_shapes`, `webgl_clipping_stencil`, `webgl_animation_keyframes` | https://threejs.org/examples/#webgl_clipping_stencil | ja (Index) | Extrude: Baukörper wachsen aus Grundrissen. Clipping: „Bauen" als animierte Schnittebene von unten nach oben. Das ist sehr billig. |
| 10 | Bruno Simon Folio 2025 | https://bruno-simon.com/ | ja | Qualitätsschalter (Low/High) und Renderer-Wahl (WebGPU/WebGL) sind ehrlich zum Gerät. Für Touch gibt es eigene Gesten. Für die Landing ein Low-Mode-Toggle übernehmen. |
| 11 | Mapbox Standard Style (Blog) | https://www.mapbox.com/blog/standard-core-style | ja | „Symbolic realism": die Basemap erkennbar, aber abstrakt, damit Daten führen. Lichtpresets Day/Dusk/Night. Für MapLibre bedeutet das eine stark entsättigte Basemap, Farbe nur für Tender. |
| 12 | deck.gl Showcase | https://deck.gl/showcase | ja | Viele Showcases (Wind Map, Internet Speed Tests, Taxo&Map) zeigen GPU-Filterung und Animation über einer ruhigen Basemap. Prinzip: Dichte über die Datenschicht, nicht über UI-Chrome. |
| 13 | CesiumJS | https://cesium.com/platform/cesiumjs/ | ja | Laufzeit-Wechsel 3D / 2D / 2.5D. Für uns: die Landing-Szene „kippt" mit derselben Kamera-Pitch in die 2D-Karte. Zeitdynamische (4D) Daten passen zu Fristen. |
| 14 | Felt | https://felt.com/ | ja | Handgezeichnete Tusche-Illustrationen laufen in leeres Papier aus und darauf liegen echte GIS-UI-Elemente (Koordinaten- und Maßstabsleiste, Legenden, Asset-Popups). Das Produkt wird als Werkzeug gezeigt, nicht als Deko. |
| 15 | Flightradar24 | https://www.flightradar24.com/ | fehlgeschlagen (403) | Nur aus Allgemeinwissen, daher **nicht belegt**: Muster Karte + Detail-Sidebar bei Auswahl. |
| 16 | Palantir Blueprint (UI-Toolkit) | https://blueprintjs.com/ | ja (dünn); palantir.com/foundry leer | Laut Palantir-Medium-Post (Snippet) für Desktop-Apps gebaut. Dark-Theme als eigenes Token-Set, nicht invertiert. Dichte, kleine Typo, wenig Farbe. |
| 17 | Cover (Fertigbau), via Siteinspire Architektur | https://www.buildcover.com/ | ja | Material als Farbsystem (Stahl schwarz/weiß, Holz, Glas). Kurze, deklarative Headlines. Prozess als nummerierte Schrittfolge. |
| 18 | Barlow Typeface | https://github.com/jpt/barlow | ja | Von kalifornischer öffentlicher Beschilderung inspiriert (Kennzeichen, Straßenschilder, Busse). Infrastruktur-DNA, OFL-1.1. |
| – | TED Portal (Datenquelle) | https://ted.europa.eu/en/ | ja | Browse nach CPV-Sektor und Leistungsort. Diese Facetten 1:1 als Filter übernehmen, dann wirken die Filter vertraut. |
| – | GSAP Showcase | https://gsap.com/showcase/ | ja | Nur Agentur- und Portfolio-Sites (Obys, OFF+BRAND, ToyFight …), kein Architektur- oder Daten-Bezug. Übernehmen: ScrollTrigger-Scrubbing als Technik. |
| – | lapa.ninja · godly.website | – | fehlgeschlagen (403 / Redirect auf recent.design ohne relevante Treffer) | – |

## 2. Abgeleitete Prinzipien

1. **Eine Kamera, eine Geschichte.** Kamerapfad vorab als Spline planen (Ref. 2) und per Scroll-Offset scrubben, nie frei animieren. Das letzte Keyframe ist exakt die Startansicht der MapLibre-Karte (Ref. 13). So wird der Übergang zum Schnitt ohne Bruch.
2. **3D tritt zurück, sobald UI kommt.** Wenn das Dashboard erscheint, wird 3D entsättigt bzw. zur Basemap. Dann trägt nur noch die Datenschicht Farbe (Ref. 11, 12).
3. **Linie vor Fläche.** Kanten-, Plan- und Absteck-Ästhetik (Ref. 1, 7, 8) ist billig, unverwechselbar und vermeidet den Plastik-Low-Poly-Look.
4. **Bauen = Clipping.** Gebäude „wachsen" über Clipping-Planes und Extrusion statt über Modell-Assets (Ref. 9). Es braucht keine GLTFs.
5. **Ehrlich zum Gerät.** InstancedMesh, DPR-Cap 1.5, Postprocessing nur auf Desktop, `prefers-reduced-motion` liefert ein statisches Poster, dazu ein Low-Mode-Toggle (Ref. 1, 10).
6. **Werkzeug zeigen, nicht Deko.** Auf der Landing echte UI-Fragmente zeigen: Score-Badge, CPV-Code, Frist, Koordinaten (Ref. 14).
7. **Dashboard-Dichte à la Blueprint.** 13–14 px UI, tabellarische Ziffern, 1 px-Linien statt Schatten und Karten-Kacheln, keine Gradients (Ref. 16).

## 3. Typografie (alle frei, Google Fonts und Fontsource)

| Rolle | Font | Fontsource | Einsatz |
|---|---|---|---|
| Display / Signage | **Barlow Condensed** 600/700 | `@fontsource/barlow-condensed` | Landing-Headlines, Spaltenköpfe im Kanban, Score-Zahl groß. Versalien mit +4 % Tracking für den Schilder-Look. |
| UI / Text | **IBM Plex Sans** 400/500/600 | `@fontsource/ibm-plex-sans` | Dashboard, Fließtext, Tabellen. Sauberer Umgang mit deutschen Umlauten und langen Komposita. |
| Daten / Codes | **IBM Plex Mono** 400/500 | `@fontsource/ibm-plex-mono` | CPV-Codes, TED-IDs, Koordinaten, Fristen-Countdown, AI-Reasoning-Zitate. |

In Next.js über `next/font/google` (`Barlow_Condensed`, `IBM_Plex_Sans`, `IBM_Plex_Mono`) einbinden, CSS-Variablen `--font-display`, `--font-sans`, `--font-mono`. Ziffern mit `font-variant-numeric: tabular-nums`.

## 4. Farbidentität: „Absteckung"

Die Richtung kommt bewusst nicht vom Warnwesten-Orange (Klischee) und nicht von Blueprint-Blau (generisch), sondern von der **Vermessungsmarkierung**: Graphit und Sichtbeton als Grund, ein einziges fluoreszierendes Markierungs-Magenta als Signal, wie gesprühte Absteckpunkte auf Asphalt. Alles andere bleibt neutral.

| Token | Hex | Rolle |
|---|---|---|
| `--ink` | `#16181A` | Graphit. Text light, Hintergrund dark |
| `--ink-2` | `#3A3F44` | Sekundärtext |
| `--steel` | `#6B747C` | Labels, Achsen, inaktive Pins |
| `--rule` | `#D3CFC6` | 1 px-Linien (light) |
| `--concrete` | `#E7E4DD` | Sichtbeton. Panels, Kanban-Spalten |
| `--paper` | `#F5F3EE` | App-Hintergrund light (Kalkpapier) |
| `--night` | `#111315` | Map- und Landing-Hintergrund dark |
| `--night-2` | `#1C1F22` | Panels dark |
| `--mark` | `#E0137A` | **Markierungs-Magenta.** Primär-Akzent: Auswahl, Fokus, Top-Tender-Pin, CTA |
| `--mark-ink` | `#B00E60` | Magenta auf hellem Grund (Kontrast AA) |
| `--chalk` | `#F2EFE6` | Kreidelinien in der 3D-Szene |

**Status: AI-Relevanz-Score** (Ton einer Skala, kein Ampel-Bunt)

| Stufe | Hex | Bedeutung |
|---|---|---|
| ≥ 80 „Treffer" | `#E0137A` (Magenta, gefüllt) | top relevant, auf der Karte größerer Pin |
| 60–79 „Prüfen" | `#16181A` / dark `#F2EFE6` (gefüllt) | relevant |
| 40–59 „Rand" | `#6B747C` (Outline) | schwach |
| < 40 „Aus" | `#B9B4AA` (gestrichelt) | ausgeblendet per Default |

**Status: Fristen** (an RAL-Signalfarben angelehnt)

| Stufe | Hex | Regel |
|---|---|---|
| abgelaufen | `#6B747C` + durchgestrichen | Frist < heute |
| kritisch | `#C8281E` (≈ RAL 3020 Verkehrsrot) | ≤ 7 Tage |
| bald | `#E8A317` (≈ RAL 1003 Signalgelb, Text immer `--ink`) | 8–21 Tage |
| offen | `#2E6B4F` (Tannengrün, gedeckt) | > 21 Tage |

Regeln: keine Verläufe, kein Glas, keine Schatten über `0 1px 0`. Eckenradius 2–4 px. Magenta höchstens ca. 5 % der Fläche. Score immer als Zahl und Farbe (farbenblind-sicher). Keine Sparkle-Icons, AI-Reasoning ist als „Begründung" in Mono gekennzeichnet.

## 5. Drei Kreativkonzepte

### A · „Lebende Baustelle" (prozedurale 3D-Baustelle)
Stilisierte, isometrische Baustelle aus Primitiven (InstancedMesh: Kräne, Container, Gerüste). Gebäude wachsen per Clipping-Plane. Scroll-Story in vier Akten: **Signal** (ein Magenta-Punkt pulsiert auf leerer Betonfläche, das ist ein neuer TED-Tender), **Baustelle entsteht**, **Firmen verbinden sich** (Fat-Lines zwischen Baustellen), **Übergang**: die Kamera steigt auf, die Szene wird zur MapLibre-Karte. Hoher Wow-Effekt, aber viele Assets und Tuning. Auf Mobile ist das riskant und kippt schnell in Spiel-Optik.

### B · „Absteckung" (Vermessungsplan in Linien) — Empfehlung
Die gesamte Landing ist ein **lebender Vermessungsplan** auf Graphit: Kreidelinien (Orano-Prinzip, Linie vor Fläche), Rasterkreuze, Höhenlinien. Beim Scrollen: (1) Deutschland wird aus Höhenlinien gezeichnet, (2) echte TED-Tender erscheinen als magentafarbene **Absteckpunkte** mit Mono-Labels (CPV, Frist, Score), (3) ein Punkt wird „herangezoomt": ein Baukörper extrudiert sich als Drahtmodell aus seinem Grundriss, daneben ein echtes UI-Fragment (Score 87, Begründung), (4) die Kamera kippt von Pitch 55° auf die exakte MapLibre-Startansicht und die Karte übernimmt. Visuell identisch zum Dashboard, daher kein Stilbruch. Low-Mode: Lines ohne Postprocessing, `reduced-motion` liefert ein SVG-Poster.

### C · „Bautafel" (typografisch, Schilder-System)
Kein großes 3D. Hero ist ein Bauschild (Bautafel) im Barlow-Condensed-Schilderstil, das live mit echten Tendern beschriftet wird (Fallblatt- bzw. Split-Flap-Ticker in Mono). Darunter steht eine kleine 3D-Säulenkarte (Deutschland-Hexbins, instanced), Höhe = Tender-Volumen je Region. Scroll führt Abschnitt für Abschnitt wie eine Baustellen-Beschilderung („Zufahrt → Prüfung → Angebot"). Sehr klar, sehr seriös, schnell gebaut, aber mit weniger „Moment".

### Score-Matrix (1–5, höher = besser; bei Dev-Zeit heißt 5 = am schnellsten)

| Kriterium | A Lebende Baustelle | B Absteckung | C Bautafel |
|---|---|---|---|
| Wow | 5 | 4 | 3 |
| Originalität | 4 | 5 | 4 |
| Professionalität | 3 | 5 | 5 |
| Klarheit | 3 | 5 | 5 |
| Machbarkeit 4 h + Agents | 2 | 4 | 5 |
| Mobile-Performance | 2 | 4 | 5 |
| Dev-Zeit | 2 | 4 | 5 |
| Präsentations-Impact | 5 | 5 | 3 |
| **Summe (max 40)** | **26** | **36** | **35** |

### Empfehlung
**B „Absteckung"** umsetzen. Es hat den höchsten Gesamtwert und schlägt eine Brücke von der Landing zum Dashboard, weil Linienstil, Magenta-Punkte und Mono-Labels identisch zur Karte sind. Der Übergang ist das Demo-Highlight. Optional einen A-Akzent übernehmen: im Zoom-Akt 2–3 Drahtmodell-Kräne (InstancedMesh, Lines). Aus C den Split-Flap-Ticker als Fallback-Hero für Mobile/Low-Mode nehmen.

Technische Leitplanken für B: R3F + drei `ScrollControls`/`useScroll` (alternativ GSAP ScrollTrigger), Kamerapfad als `CatmullRomCurve3`, `Line2`/`LineSegments2` für Fat-Lines, Extrusion via `ExtrudeGeometry` + Clipping-Plane, `InstancedMesh` für Punkte, `dpr={[1, 1.5]}`, kein Postprocessing auf Mobile, Szene per `next/dynamic` mit `ssr:false` laden. MapLibre-Style: eigener entsättigter Style in Graphit/Beton, Tender-Layer als `circle`-Layer mit Score-Stufen aus Abschnitt 4.
