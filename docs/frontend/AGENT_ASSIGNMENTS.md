# Agent Assignments – Frontend (v2, nach Plan-Review)

## Regeln für alle Agenten

- **Arbeitsort:** eigener Worktree `../foresight-wt/<name>` mit eigenem Branch, Base ist `frontend/main` nach WP0.
- **Dateien:** Jeder Agent bearbeitet nur seine eigenen Dateien. **Niemand außer WP0** ändert `package.json`/Lockfile, `src/shared/ui/**`, `src/shared/contracts/**`, `src/lib/trpc/**`, `src/app/{layout,providers,globals.css}`, `(dashboard)/layout.tsx` oder `opportunities/client/mocks/fixtures*`. Fehlt etwas, meldet der Agent es dem Orchestrator.
- **Tabu:** keine Backend-Dateien (`src/server/**`, `src/modules/*/server/**`, `src/app/api/**`) und kein Merge nach `main`.
- **Daten:** nur über `trpc.*`-Hooks. Mock-Handler eines Moduls liegen in `src/modules/<modul>/client/mocks/handlers.ts`, der Aggregator von WP0 sammelt sie ein. Mutationen schreiben in den gemeinsamen `mockStore` (localStorage).
- **UI-Texte:** Deutsch, nüchtern, mit echten Seed-Werten (TED-ID, CPV, Frist). Keine lucide-„Sparkle“-Icons für KI.
- **Übergabe:**
  - `pnpm typecheck && pnpm lint && pnpm build` sind grün.
  - Bericht mit Ergebnis, Dateien, Checks und offenen Punkten.
  - Screenshots bei 375 px und bei 1440 px.

## Arbeitspakete

| WP | Agent | Branch | Dateien (exklusiv) | Akzeptanzkriterien | Prio |
|---|---|---|---|---|---|
| **WP0** | Orchestrator | `frontend/main` | Scaffold-Config, Tokens und Fonts (`next/font`: Plex Sans 400/600, Plex Mono 400, Barlow Condensed 600), **alle** Libraries und shadcn-Komponenten vorab, tRPC-Client, mockLink-Aggregator, mockStore, Fixtures (aus Elions TED-Seed, sonst realistisch anonymisiert), Contract-Entwurf (PR mit Elion), `(dashboard)/layout.tsx` (Shell, Bottom-Nav), Session-Guard, `useSession` in `src/modules/auth/client` | Build grün; Shell mit Mock-Session navigierbar; `?mock=limit\|error\|empty` greifen | P0 |
| **WP1** | Onboarding Engineer | `frontend/onboarding` | `src/app/{join,onboarding}/**`, `src/modules/company/client/**`, Limit-Screen | Session-Zustände (`none`, `active`, `limit_reached`, abgelaufen) sauber dargestellt. Stepper mit 3 Schritten und Zod-Validierung. Presets befüllen nur das Formular. Analyse-Visualisierung folgt dem echten `profileStatus`. Profil ist bestätigbar und editierbar (Leistungen, Radius). Bei 375 px ohne horizontales Scrollen | P0 |
| **WP2** | Dashboard & Map Engineer (sequenziell: erst Liste und Detail, dann Karte) | `frontend/dashboard` | `(dashboard)/opportunities/**`, `src/modules/opportunities/client/{list,detail,cover-letter,map}/**`, eigene Primitive (ScoreRing, DeadlinePill, Unknown) in `opportunities/client/ui/` | **Teil A, bis T+2:00:** Liste mit Desktop-Zeilen und mobilem Zweizeilen-Layout. Filter und Sortierung. „unbekannt“ bei `null`. Detail mit Schriftfeld-Kopf, Score-Aufschlüsselung („vorläufige Gewichtung“), Risiken, TED-Link und Anschreiben (generieren, bearbeiten, speichern, Dirty-Warnung). CTA „In Akquise übernehmen“. **Teil B, bis T+3:00:** MapLibre mit OpenFreeMap positron, Firmenstandort und Radius, Score-Säulen (`fill-extrusion`, wachsend), Klick öffnet Sheet und `flyTo`, Hinweis „N ohne Standort“, bei Kartenfehler Auto-Fallback auf die Liste, auf Mobile 2D. Lazy geladen | P0/P1 |
| **WP4** | Kanban Engineer | `frontend/kanban` | `(dashboard)/acquisition/**`, `src/modules/acquisition/client/**` | 4–5 Spalten laut Contract. dnd-kit mit Maus und Tastatur, Optimistic Move mit Rollback. Mobil: Tabs und „Status ändern“-Menü. Detail: Notizen (Pflicht), danach optional Fristen, Kontakte (nur Eingabe) und KI-Checkliste | P1 |
| **WP5** | Three.js Simulation Engineer (isoliert, eigene Route) | `frontend/three-scene` | `src/modules/landing/client/scene/**`, `src/app/lab/scene/page.tsx` | **Pflicht:** Linienplan, dann Gelände, dann ein Kran mit Hubzyklus, ein geschossweise wachsendes Gebäude mit Gerüst, ≥ 40 instanzierte Box-Worker, Straße und Gleis erscheinen. **Stretch:** Bagger, 2 LKW. API `<SiteScene progress={ref} quality/>`. ≤ 120 Draw Calls, PerformanceMonitor, Poster-Fallback. **Gate T+2:30:** sieht es hochwertig aus? Wenn nicht, gibt es Poster statt Szene | P2 |
| **WP5b** | GSAP Story Engineer (nach dem Gate) | `frontend/landing` | `src/app/page.tsx`, `src/modules/landing/client/story/**` | 3 bis 4 deutsche Kapitel. ScrollTrigger scrubbt `progress`. Reduced Motion schaltet auf Schnitte. Mobil Poster und Split-Flap-Ticker. Übergang zur Karte als **harter Schnitt mit Blueprint-Wipe**. Die Landing legt **keine** Session an | P2 |
| **WP6** | Presentation Engineer | `frontend/presentation` | `src/app/present/**`, `src/modules/presentation/client/**` | Nur `presentation.stats`. Deterministisches **SVG-Radiallayout**: Firmen außen nach Bundesland, Tender innen, gezogene Linien ohne Score-Zahl. Polling-Diff animiert neue Knoten. Split-Flap-Zähler, QR (statisches SVG) und Spotlight. Offline zeigt den letzten Stand mit Zeitstempel. Legt **keine** Session an | P2 |
| **WP7** | QA Reviewer (liest nur, schreibt Tests) | `frontend/testing` | `tests/**`, vitest-Config | vitest für Formatter (Frist, Distanz, Score-Stufe, `null`). Checkliste für Mobile, A11y, Reduced Motion und Fehlerzustände auf der HTTPS-Domain. Bericht mit Repro | P1 |

## Parallelität (höchstens 4 gleichzeitig schreibend)

- **Block A, T+1:20 bis T+3:00:** WP1, WP2, WP4 und WP5. WP5 berührt keine gemeinsamen Dateien und braucht kaum Review. Erst am Gate wird entschieden, ob es in die Landing kommt.
- **Block B, T+3:00 bis T+4:00:** WP5b (nur bei Go), WP6 und WP7.
- **Merge-Reihenfolge nach `frontend/main`:** WP0, dann WP2-A, WP1, WP4, WP2-B, WP6, WP5/5b. Vor jedem Merge laufen Rebase, Build und eine Kurzsichtung durch den Orchestrator. PRs an `main` gehen nur nach Absprache mit Elion.
