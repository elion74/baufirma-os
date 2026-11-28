# Plan-Review – Frontend (unabhängig, kritisch)

Grundlage: README.md (Quelle der Wahrheit), beide Orchestrator-Prompts, alle Dateien in `docs/frontend/`. Rahmen: 2 Personen, ca. 5–6 h, noch kein Code. Verdikte: **OK** / **RISK** / **CHANGE**.

## 1. Zeitbudget – CHANGE
- WP0 in 40 min (Scaffold, shadcn, Tokens, Fonts, tRPC-Client, mockLink mit Latenz, Fehlerfällen und Live-Fallback pro Prozedur, Contract mit Fixtures, 5 Primitive, `/lab/ui`) ist unrealistisch. Realistisch sind 75–90 min. Das verschiebt alles danach.
- Überdimensioniert sind **WP5** (Kran mit Hubzyklus, Bagger mit 3 Gelenken, LKW auf Pfaden, 40–60 Worker, Geschosswachstum und Edges, alles in 2 h), **WP5b** (4 Kapitel plus Crossfade), **WP6** (Force-Graph, Einflug, Spotlight, Minikarte, Offline-Stand) und das **WP4-Detail** (Kontakte, Fristen, KI-Checkliste).
- In der README-MVP-Liste fehlen Landing und `/present` ganz, und 3D ist dort ausdrücklich „nachrangig“.
- Ein Mensch reviewt 5 parallel schreibende Agenten. Das ist der eigentliche Engpass.
- **Fix:** höchstens 3 parallele Agenten in Block A (WP1, WP2+WP3, WP4). WP5 erst starten, wenn die Kernstrecke steht, und mit Gate bei T+2:30 (siehe 11). WP0 auf das Minimum kürzen: Primitive baut WP2.

## 2. 3D-Technik – RISK
- Die prozedurale Szene mit InstancedMesh, Clipping-Planes und einer Kamera auf einem CatmullRom-Spline, gescrubbt über einen Ref, ist technisch sauber.
- Riskant: `EdgesGeometry` über instanzierten Volumina braucht eigene instanzierte LineSegments, sonst explodieren die Draw Calls. Fat Lines (Line2) kosten Zeit beim Tuning.
- **Die „exakte“ Kamerapose für MapLibre** setzt voraus, dass FOV (MapLibre ca. 36,87°), Mercator-Skalierung und Pitch übereinstimmen. Das schafft man nicht in einem Nachmittag, und ein Crossfade mit Versatz sieht schlechter aus als ein bewusster Schnitt.
- Die README verortet 3D **auf der Karte**: Pitch, Score-Säulen, Radius, Kamerafahrt. Die Landing ist eine Zugabe.
- **Fix:** Den Übergang von Anfang an als Blueprint-Wipe mit hartem Schnitt planen, ohne Pose-Matching. Szene auf Kran, ein wachsendes Gebäude und instanzierte Worker als einfache Boxen beschränken. Kein Bagger mit Gelenken.

## 3. Unabhängigkeit der WPs / Datei-Kollisionen – CHANGE
- **mockLink-Registry:** `src/lib/trpc/mock-link.ts` gehört WP0, aber jedes WP braucht neue Handler und Mock-Fälle. Ergebnis: ständige Anfragen an den Orchestrator oder Merge-Konflikte.
  - Fix: Die Registry setzt sich per Glob bzw. Import-Map aus `src/modules/*/client/mocks/handlers.ts` zusammen. Jedes Modul exportiert seine Handler, und WP0 schreibt nur den Aggregator.
- **Zustandsbehaftete Mocks fehlen:** `createFromMatch`, `move` und `coverLetter.save` brauchen einen gemeinsamen In-Memory-Store, im Browser per `localStorage`. Sonst endet die Klickstrecke bei der Übernahme in die Akquise.
- **`(dashboard)/layout.tsx` (WP2)** enthält Navigation, Session-Guard und Bottom-Nav. Davon hängen WP4 (Akquise-Route) und WP1 (Redirect nach dem Onboarding) ab.
  - Fix: Layout und Session-Guard gehören in WP0. Der Guard nutzt `session.get` aus WP1-Code, deshalb gehört der Session-Hook in `src/modules/auth/client` und wird in WP0 vorgezogen.
- **`opportunities/client/mocks/`** wird von WP2 und WP3 gemeinsam genutzt, ein Owner fehlt.
  - Fix: WP0 legt die Fixtures an, beide WPs lesen nur.
- **shadcn:** Jeder Agent würde `shadcn add` ausführen, was `src/shared/ui`, `package.json` und das Lockfile ändert.
  - Fix: WP0 installiert die vollständige Liste vorab (button, input, form, sheet, dialog, tabs, select, badge, skeleton, toast/sonner, dropdown-menu, textarea, tooltip). Dazu alle Libraries: maplibre-gl, @dnd-kit, three/r3f/drei, gsap.
- **WP5b ↔ WP3:** Der Crossfade braucht die Karte. Das ist eine versteckte Abhängigkeit, die mit dem harten Schnitt (siehe 2) entfällt.

## 4. Konflikte mit dem Backend – RISK
- Beide Prompts starten mit „Code prüfen“, und Elions Priorität 1 ist DB und Sessions. Ohne Absprache scaffolden **beide** bei T+0.
- Elion braucht in denselben Dateien: drizzle, pg, `@trpc/server`, `next.config` (`output: "standalone"`), Dockerfile und `.env.example`.
- **Fix:** In den ersten 10 min festlegen: **ein** Scaffold-Commit auf `main` mit Next, pnpm, tRPC v11, Query v5 und Zod 3 oder 4 (eindeutig). Danach Ownership laut Tabelle.
- **Kein Frontend-Stub in `root.ts`.** Elion committet bis T+0:30 ein Skelett aus `src/server/trpc.ts` und `root.ts`, in dem alle Contract-Prozeduren `NOT_IMPLEMENTED` werfen. Damit gibt es einen einzigen Owner und keine Konflikte.
- Die Pfade `src/server/**` und `src/lib/trpc` stehen nicht in der README-Struktur (`modules/*`, `shared/*`). Sie gemeinsam bestätigen oder in `src/shared/` und `src/modules/*/server` unterbringen.
- **Session-Cookie über tRPC-Mutation:** Der Fetch-Adapter muss `resHeaders` setzen. Das muss mit Elion geklärt werden, sonst setzt `/join` kein Cookie.

## 5. Vertrag vs. README – CHANGE
- **Fehlt:** der Suchradius (`searchRadiusKm`). Die README verlangt einen „visualisierten Suchradius“, aber der Contract enthält keinen.
- **Über die README hinaus, als Vorschlag okay, aber zu markieren:** `locations[]`, `specializations`, 6 Kanban-Status (README: „einfaches Kanban“, besser 4–5), das komplette `presentation.*` samt Event-Feed, `estimatedValue` (nur aus TED und `nullable`, niemals aus dem LLM; README: keine erfundenen Preise).
- **Produktname „Foresight“** und **englische Kapiteltexte** weichen von der README („Baufirma OS“) ab. Vor dem Bau entscheiden, sonst gibt es später Copy-Umbau.
- **Fix:** Radius ergänzen. `presentation.stats` als einzige neue Prozedur. R2 (Event-Feed) streichen.

## 6. Unnötige Dependencies – CHANGE
- **`react-force-graph-2d` streichen.** Bei ≤ 10 Firmen und ≤ 30 Tendern reicht ein deterministisches radiales SVG-Layout. Es ist kleiner, besser kontrollierbar und passt zum Stil.
- **`gsap`:** Nur behalten, wenn die Landing wirklich gebaut wird. Sonst reicht drei `ScrollControls` bzw. ein eigener Scroll-Listener.
- **`@fontsource/*`** (RESEARCH) entfällt, weil `next/font` verwendet wird. Schriftschnitte reduzieren auf Plex Sans 400/600 und Barlow 600.
- **Kenney- und KayKit-Assets:** komplett streichen, die 30 min fehlen.
- **Playwright:** nur ein einziger Smoke-Test, sonst eine manuelle Checkliste. Der Browser-Download kostet Zeit.

## 7. Smartphone – OK mit Lücken
- **Gut gelöst:** `/join` ohne 3D, Karte auf Mobile in 2D, Kanban-Tabs, `svh/dvh`, 375 px als Mindestbreite.
- **Lücke 1:** Die „Tabellenzeilen“ der Liste brauchen bei 375 px ein eigenes Zeilenlayout (zweizeilig, ScoreRing links).
- **Lücke 2:** Bottom-Sheet und Kartengesten kollidieren mit dem iOS-Scroll.
- **Lücke 3:** Ein `Secure`-Cookie braucht HTTPS. Handys können weder `localhost` noch eine LAN-IP ohne TLS nutzen.
- **Fix:** Ab T+3:00 auf der Coolify-Domain mit TLS testen, nicht erst in der QA-Phase. Den QR-Code auf die finale Domain erzeugen.

## 8. Präsentationsmodus – RISK
- **Session-Verbrauch:** `/present` und `/` dürfen **keine** Session anlegen. Sonst belegt der Beamer 1 von 10 Plätzen, und dasselbe gilt für eure Testgeräte.
  - Fix: Sessions nur auf `/join` erzeugen. Vor der Demo ein Reset-Skript ausführen bzw. abgelaufene Sessions löschen. `MAX_ACTIVE_SESSIONS` per ENV für das Event setzen (R7, vor der Generalprobe).
- **Datenschutz:** Bei ≤ 10 Teilnehmern machen Region plus Leistungskategorie plus Kanten mit Score eine Firma identifizierbar, denn der Saal weiß, wer gerade gescannt hat.
  - Fix: Nur Bundesland und **eine** Leistungsklasse zeigen. Kanten ohne Score-Zahl. Niemals Name, Website oder Freitext. Öffentlich gecacht (5–10 s) und rate-limited.
- **Event-Feed:** Polling mit Diff im Client reicht völlig.

## 9. Wow-Moment – RISK
- Der Wow ist auf drei Orte verteilt (Landing, Karte, Beamer) und damit an keinem garantiert.
- Der stärkste und zuverlässigste Moment ist: **Publikum scannt → eigene Firma erscheint binnen Sekunden auf dem Beamer → auf dem Handy fliegt die Karte zum besten Treffer, und die Säulen wachsen.**
- Die Landing sieht nur, wer am Laptop scrollt.
- **Fix:** Karte und `/present` polieren. Die Landing ist Bonus.

## 10. Was generisch / KI-generiert wirken kann – RISK
- Generisch wirken: shadcn-Defaults (Card, Badge, lucide-Icons), die englischen Claims „Intelligence connects the dots“ und „From signal to site“, ein Netzwerkgraph mit wandernden Partikeln (das Standard-Bild für „KI-Netzwerk“), eine Low-Poly-Baustelle mit Kränen und der Name „Foresight“.
- **Fix:** Deutsche, nüchterne Copy mit echten TED-IDs, CPV-Codes und Fristen aus dem Seed. Schriftfeld-Header und Messpunkt-Marker konsequent durchziehen. shadcn-Komponenten auf Tokens umstylen (Radius 2 px, keine Schatten).

## 11. Kill-Switch-Reihenfolge – CHANGE
- Die aktuelle Reihenfolge streicht zuerst etwas Billiges, das kaum geplant ist (Terrain), und erst zuletzt den größten Zeitfresser.
- **Neue Reihenfolge:** (1) Event-Feed (R2), (2) Crossfade (von Anfang an harter Schnitt), (3) Landing-Kapitel 3, (4) Force-Graph → Zähler und Tenderliste, (5) Bagger, LKW und Edges in der Szene, (6) Kontakte, Fristen und KI-Checkliste im Akquise-Detail (Notizen bleiben), (7) **gesamte 3D-Landing → Poster**, harte Entscheidung beim Gate T+2:30, (8) Drag & Drop (Status-Menü ist auf Mobile ohnehin primär), (9) OSM-3D-Gebäude.
- **Unverhandelbar:** Onboarding, Liste, Detail mit Anschreiben, Karte mit Radius und flyTo, Übernahme in ein einfaches Kanban, mobil, deployt.

## 12. Demo ohne Backend – OK, mit Bedingungen
- Der mockLink trägt die UI.
- Bedingung 1: `NEXT_PUBLIC_USE_MOCKS` wird zur **Build-Zeit** eingebrannt. Ein Mock-Image muss also separat gebaut werden. Alternativ ein Runtime-Schalter über `?mock=1` bzw. ein Cookie.
- Bedingung 2: Mutationen brauchen den In-Memory- bzw. `localStorage`-Store (siehe 3).
- Bedingung 3: Fixtures müssen aus echten TED-Daten stammen (R6). Elion liefert früh, spätestens bis T+1:00, 15–30 Datensätze als JSON. Bis dahin sind sie sichtbar als „Demo-Daten“ gekennzeichnet.
- **Fix:** Einen statischen Mock-Deploy als Notfall-URL bereithalten und als zweiten QR-Code ausdrucken.

## Weitere Lücken
- **Tests:** vitest für Formatter (Frist-Stufen, Score-Buckets, „unbekannt“), Fixtures bei `pnpm test` gegen Zod parsen, ein Playwright-Smoke-Test auf 375 px.
- **i18n:** UI komplett Deutsch ohne i18n-Bibliothek; `Intl` mit `de-DE` und `Europe/Berlin` für Fristen und Distanzen.
- **Offline-Fallback:** OpenFreeMap ist eine externe Abhängigkeit bei schlechtem Saal-WLAN. Bei Style- oder Tile-Fehler automatisch auf die Liste fallen. Ohne Backend zeigt `/present` den letzten Stand aus `localStorage`.
- **Deployment:** `output: "standalone"`, `next/font` lädt beim Docker-Build aus dem Internet, Healthcheck, MapLibre-CSS importieren und Attribution sichtbar lassen, QR-Code als statisches SVG auf die finale Domain.
- **Worktrees:** 5 parallele `next build` auf einem Laptop dauern lange. Builds nur bei der Übergabe ausführen, dazwischen `typecheck`.

## Top 8 required changes
1. **Ein gemeinsamer Scaffold-Commit in den ersten 10 min:** pnpm, Next, tRPC v11, Query v5, Zod-Version, `output: "standalone"`. Elion besitzt `src/server/{trpc,root}.ts` als Skelett mit `NOT_IMPLEMENTED` bis T+0:30. Kein Frontend-Stub.
2. **Parallelität auf 3 schreibende Agenten begrenzen**, nämlich WP1, WP2+WP3 und WP4. WP0 auf 75–90 min ansetzen. WP5 und WP5b erst nach der Kernstrecke, mit hartem Go/No-Go bei T+2:30.
3. **mockLink als Aggregator** über `src/modules/*/client/mocks/handlers.ts`, dazu ein zustandsbehafteter Mock-Store für Mutationen. Fixtures und der gemeinsame Ordner `opportunities/mocks` gehören WP0.
4. **Dashboard-Layout, Session-Guard und alle shadcn-Komponenten und Libraries** liegen in WP0. Kein Agent ändert `package.json` oder `shared/ui`.
5. **Contract-Korrekturen:** `searchRadiusKm` ergänzen. Event-Feed streichen. 4–5 Kanban-Status. `estimatedValue` nur aus TED. Name (Baufirma OS vs. Foresight) und Sprache (Deutsch) vor dem Bau festlegen.
6. **Präsentationsmodus härten:** `/` und `/present` erzeugen nie eine Session. Session-Reset vor der Demo. `MAX_ACTIVE_SESSIONS` per ENV entscheiden. Öffentliche Stats nur grob (Bundesland, eine Leistungsklasse, keine Scores pro Firma), gecacht und rate-limited.
7. **3D entschärfen:** kein Pose-Matching, sondern ein Blueprint-Wipe als harter Schnitt. Szene auf Kran, wachsendes Gebäude und Box-Worker begrenzen. `react-force-graph-2d` durch ein SVG-Radiallayout ersetzen. Assets streichen. Kill-Switch-Reihenfolge wie in Abschnitt 11.
8. **Demo-Absicherung:** ab T+3:00 auf der HTTPS-Domain mit echten Handys testen; Runtime-Mock-Schalter bzw. separater Mock-Deploy als Notfall-URL mit zweitem QR; echte TED-Seed-Daten bis T+1:00; Karten-Fallback auf die Liste; vitest für Formatter plus ein 375-px-Smoke-Test.

---

## Umsetzung der Review durch den Orchestrator (v2)

| # | Änderung | Entscheidung |
|---|---|---|
| 1 | Gemeinsamer Scaffold, Elion besitzt `root.ts` | **übernommen** (INTEGRATION §6, Plan §3a) |
| 2 | Höchstens 3 Agenten, WP0 dauert 70–90 min | **teilweise:** WP0 bekommt 70 min. Es laufen **4** Agenten parallel, weil WP5 vollständig isoliert ist (eigene Route, keine gemeinsamen Dateien, kaum Review) und der Auftrag 3D parallel zum Kern verlangt. Dafür entscheidet das harte Gate bei T+2:30. WP2 und WP3 werden zu einem sequenziellen Paket zusammengelegt |
| 3 | mockLink als Aggregator mit mockStore | **übernommen** |
| 4 | WP0 übernimmt Layout, Guard, shadcn und alle Libraries | **übernommen** |
| 5 | Radius ergänzen, R2 streichen, 5 Spalten, `estimatedValue` nur aus TED, Sprache | **übernommen.** Die UI ist Deutsch. Der Produktname bleibt eine offene Frage an den User |
| 6 | Session- und Privacy-Härtung für `/present` | **übernommen** |
| 7 | 3D entschärfen, harter Schnitt, SVG statt Force-Graph, keine Assets | **übernommen.** Bagger und LKW bleiben nur als Stretch |
| 8 | HTTPS-Test ab T+3:00, Notfall-URL, Seed bis T+1:00, Karten-Fallback, vitest | **übernommen** |
