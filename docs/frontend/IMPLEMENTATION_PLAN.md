# Implementation Plan – Foresight Frontend

Quelle der Wahrheit ist die README.md. Prioritäten: P0 Kernablauf, P1 Karte, Kanban und Backend-Integration, P2 3D-Landing und Präsentation, P3 Extras.

## 1. Architektur

```text
src/
├── app/
│   ├── layout.tsx, providers.tsx, globals.css         # Owner: WP0
│   ├── page.tsx                                       # Landing (Story) – Desktop; Mobile → kurze statische Variante
│   ├── join/page.tsx                                  # QR-Ziel: Session → Onboarding (ohne 3D!)
│   ├── onboarding/page.tsx (+ _components)
│   ├── (dashboard)/layout.tsx                         # App-Shell: Sidebar desktop / Bottom-Nav mobil
│   ├── (dashboard)/opportunities/page.tsx             # Liste + Filter, Toggle Liste/Karte
│   ├── (dashboard)/opportunities/[matchId]/page.tsx   # Detail + Anschreiben
│   ├── (dashboard)/acquisition/page.tsx               # Kanban
│   ├── (dashboard)/acquisition/[opportunityId]/page.tsx
│   ├── present/page.tsx                               # Beamer-Modus (nur Aggregate)
│   └── api/trpc/[trpc]/route.ts                       # BACKEND
├── lib/trpc/{client.ts, mock-link.ts}                 # Owner: WP0
├── modules/
│   ├── auth/client/, company/client/, opportunities/client/{list,detail,map,cover-letter}/,
│   ├── acquisition/client/, presentation/client/, landing/client/scene/
│   └── */client/mocks/                                # typisierte Fixtures (gegen Zod geparst)
└── shared/
    ├── contracts/                                     # GEMEINSAM mit Elion
    ├── ui/                                            # shadcn + eigene Primitive
    └── config/client-env.ts                           # NEXT_PUBLIC_USE_MOCKS
```

**Datenzugriff:** Die UI nutzt nur `trpc.x.y.useQuery/useMutation`. Bei `NEXT_PUBLIC_USE_MOCKS=true` ersetzt ein eigener `mockLink` den `httpBatchLink`. Der Link enthält typisierte Handler pro Prozedurpfad, simuliert 300–800 ms Latenz und liefert Fehlerfälle über `?mock=limit|error|empty`. Er kann pro Prozedur auf live umschalten, sodass für den Wechsel kein UI-Umbau nötig ist. Dünne Modul-Hooks (`useOpportunities`) kapseln Query-Keys, Invalidierung und Optimistic Updates.

**Stack und Versionen** (am 28.11.2026 per npm geprüft): next (aktuelles 15/16), react 19, three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9, gsap 3.15.1, @gsap/react 2.1.2, maplibre-gl 6.20.0, @dnd-kit/core. Die Versionen werden exakt gepinnt.

**Neue Library über README hinaus:** nur `gsap` (Scroll-Choreografie, seit 3.13 frei), und nur bei Go am 3D-Gate.

Nach dem Review **gestrichen**: react-force-graph (ersetzt durch SVG-Radiallayout), Lenis, Postprocessing, Terrain, Kenney/KayKit-Assets und Fontsource (stattdessen `next/font`). Der QR-Code kommt als statisches SVG. `next.config` bekommt `output: "standalone"` für Docker.

**Mocks (v2):**
- Der `mockLink` sammelt die Handler aus `src/modules/*/client/mocks/handlers.ts` ein. Typisiert sind sie über die Zod-Contracts, das Frontend wartet also nicht auf `AppRouter`.
- Ein `mockStore` in localStorage hält Mutationen fest. So läuft die Klickstrecke bis ins Kanban.
- `NEXT_PUBLIC_USE_MOCKS` wird zur Build-Zeit eingebrannt. Dazu kommen ein Runtime-Override `?mock=1` per Cookie und ein separater **Mock-Deploy als Notfall-URL** mit eigenem QR-Code.

**Wow-Schwerpunkt (v2):**
- Primär sind die **Karte** (Score-Säulen wachsen, `flyTo`) und **`/present`**: Das Publikum scannt, die eigene Firma erscheint auf dem Beamer, und auf dem Handy fliegt die Karte zum besten Treffer.
- Die 3D-Landing ist ein Bonus mit Gate bei T+2:30.

**Kartenbasis:** OpenFreeMap. Kein API-Key, Attribution ist Pflicht. Styles: `positron` für das Dashboard, `liberty` mit `building-3d` für den Wow-Modus.

## 2. Performance- und Qualitätsregeln (für alle WPs verbindlich)

- Alles mit `window` (three, gsap, maplibre, force-graph) liegt in `"use client"` und wird über `dynamic(..., { ssr: false })` geladen. Die Landing lädt keine MapLibre-Bundles, bevor Kapitel 4 erreicht ist.
- Canvas:
  - DPR: `dpr={[1, 1.75]}` mit `PerformanceMonitor`. Bei Decline fällt die DPR auf 1, bei Fallback greift der Low-Quality-Modus (ohne Schatten, halbe Worker).
  - Pausieren: Ein IntersectionObserver und `visibilitychange` schalten `frameloop` auf `"never"`.
- Fallbacks und Bedienbarkeit:
  - Ohne WebGL2 oder bei Fehlern zeigt eine ErrorBoundary ein statisches Poster pro Kapitel.
  - Bei `prefers-reduced-motion` wird nicht gescrubbt. Stattdessen gibt es Schnitte zwischen 4 festen Kamerapositionen, und die Ambient-Animation wird verlangsamt.
  - Karte: 2D ist auf Mobile Standard. 3D (Pitch + Extrusion) wird erst auf Desktop oder per Toggle aktiv.
- Jede Ansicht hat die Zustände loading (Skeleton), empty, error (Retry), `limit_reached` und „unbekannt“ (`null`).
- Mindestbreite 375 px, Tastatur bedienbar, sichtbarer Fokusring, `aria-live` für den Analysefortschritt.
- iOS: `100svh/dvh`, `ScrollTrigger.config({ ignoreMobileResize: true })`, kein Pinning des Canvas.

## 3. Phasen und Zeitplan (≈ 5,5 h ab Freigabe, T = Startzeit)

| Zeit | Phase | Inhalt | Gate |
|---|---|---|---|
> **v2 (nach Review) ersetzt diese Tabelle**, siehe Abschnitt 3a. Die alte Fassung bleibt zur Nachvollziehbarkeit stehen.

| T+0:00–0:40 | **WP0 Fundament** (Orchestrator) | Scaffold: Next und Tailwind, shadcn-Basis, Design-Tokens, Fonts, tRPC-Client, mockLink, Contract-Entwurf mit Fixtures, Primitive (ScoreRing, Unknown, DeadlineLabel, Distance, StatusPill). Parallel 15 min Contract-Abstimmung mit Elion | `typecheck`, `lint` und `build` grün; Demo-Seite rendert Mock-Daten |
| T+0:40–2:40 | **Parallelblock A** | WP1 Onboarding, WP2 Dashboard+Detail, WP3 Karte, WP4 Kanban, WP5 3D-Szene (isoliert, eigene Route `/lab/scene`) | Jedes WP grün im eigenen Worktree |
| T+2:00 | Zwischen-Merge | WP1 + WP2 auf `frontend/main`, damit die Kernstrecke früh steht | Klickstrecke QR → Detail mit Mocks |
| T+2:40–3:30 | **Integration 1** | WP3 und WP4 mergen; auf Elions echte Prozeduren umschalten, wo sie fertig sind; WP5 in die Landing einbauen (Story und Übergang) | Kernablauf live gegen das Backend |
| T+2:40–3:40 | **Parallelblock B** | WP6 `/present`, WP5 Feinschliff (Übergang 3D zur Karte) | – |
| T+3:40–4:20 | **QA** | WP7: Smartphone-Tests (iOS/Android), Lighthouse mobil, Reduced Motion, Fehlerzustände | Keine P0/P1-Bugs offen |
| T+4:20–5:00 | Deployment-Unterstützung mit Elion, Test auf dem Beamer-Laptop, Generalprobe | – | Demo zweimal fehlerfrei |
| T+5:00–5:30 | Puffer und Freeze | nur noch Bugfixes | – |

**Kill-Switches bei Zeitnot** (in dieser Reihenfolge streichen):
1. Terrain und OSM-3D-Gebäude
2. Übergang 3D → Karte, ersetzt durch einen harten Schnitt mit Blueprint-Wipe
3. Event-Feed in `/present`, nur noch Polling-Diff
4. Kapitel 3 „companies connect“ der Landing
5. Drag & Drop, ersetzt durch Status-Menü
6. Die gesamte 3D-Landing, ersetzt durch ein statisches Poster mit CTA

Nicht verhandelbar: P0 (Onboarding, Liste, Detail) und das mobile Layout.

## 3a. Zeitplan v2 (verbindlich)

| Zeit | Inhalt | Gate |
|---|---|---|
| T+0:00–0:10 | **Sync mit Elion:** ein gemeinsamer Scaffold-Commit (pnpm, Next, tRPC v11, Query v5, Zod-Version, standalone). Ownership laut INTEGRATION_REQUIREMENTS. Elion liefert das Skelett `src/server/{trpc,root}.ts` bis T+0:30. Seed-Daten bis T+1:00 | Absprache steht |
| T+0:10–1:20 | WP0 (Orchestrator) | Shell und Mock-Strecke navigierbar, Build grün |
| T+1:20–3:00 | Block A: WP1, WP2, WP4, WP5 | T+2:00 Merge WP2-A und WP1; **T+2:30 3D-Gate** |
| T+3:00 | Erster Deploy auf HTTPS-Domain (mit Elion), echte Handys | Cookie und Session über TLS ok |
| T+3:00–4:00 | Block B: WP6, WP5b (bei Go), WP7. Live-Umschaltung prozedurweise | Kernstrecke live |
| T+4:00–4:40 | QA-Fixes, Beamer-Laptop-Test, Session-Reset, `MAX_ACTIVE_SESSIONS` entscheiden | Keine P0/P1-Bugs |
| T+4:40–5:30 | Generalprobe 2×, Freeze, Notfall-URL bereit | Demo steht |

**Kill-Switch-Reihenfolge v2:**
1. Landing-Kapitel 3
2. Bagger und LKW
3. Spotlight in `/present`
4. Kontakte, Fristen und Checkliste im Akquise-Detail (Notizen bleiben)
5. **Gesamte 3D-Landing durch ein Poster ersetzen** (Entscheidung am Gate T+2:30)
6. Drag & Drop, nur noch Status-Menü
7. `/present`-Graph, nur noch Zähler und Tenderliste
8. OSM-3D-Gebäude

Unverhandelbar: Onboarding, Liste, Detail mit Anschreiben, Karte mit Radius und flyTo, einfaches Kanban, mobil, deployt.

## 4. Akzeptanz der Kernstrecke (Demo-Skript)

1. Beamer: `/present` zeigt QR, Live-Zähler und das wachsende Netz.
2. Handy: Nach dem QR-Scan erscheint `/join`, und in unter 2 s öffnet sich das Onboarding. Es wird kein 3D geladen.
3. Ein Preset-Chip wird gewählt oder die eigene Firma eingegeben. Die Analyse-Visualisierung zeigt den echten `profileStatus`, das Profil wird bestätigt.
4. Die Chancenliste zeigt Score, Begründung, Frist und Entfernung, mit „unbekannt“ wo `null`. Filter funktionieren.
5. Per Toggle erscheint die Karte: Firmenstandort, Radius, Score-Säulen und eine Kamerafahrt zum Marker.
6. Detail: TED-Link, Risiken, Empfehlung. „Anschreiben generieren“ führt zu einem bearbeitbaren Text, der gespeichert wird.
7. „In Akquise übernehmen“ legt eine Kanban-Karte an. Sie wird verschoben, und eine Notiz wird hinzugefügt.
8. Beamer: Die neue Firma erscheint als Knoten, die Matches erscheinen als Kanten.
