# Übergabe Frontend → Elion (Stand 28.11.2026)

> **Aktualisiert:** Deployment-Anleitung in `docs/DEPLOYMENT.md`, Präsentationsablauf in `docs/PITCH_GUIDE.md`. Die Prüfergebnisse unten stammen vom Stand `991419e`. Die aktuellen Ergebnisse stehen in `docs/DEPLOYMENT.md`, Abschnitt 10.

**main = `991419e`** plus dieses Dokument. `main` enthält das komplette Frontend und Elions `backend/mvp-foundation` (`39ad677`), unverändert gemergt.

Die Entwicklungsbranches `frontend/*` und ihre Worktrees bleiben als Absicherung bestehen. Der alte Designstand liegt auf `frontend/archive-plan-design`.

## 1. Lokal starten

```bash
npm ci
cp .env.example .env               # DB/Session/Gemini/TED-Variablen
docker compose up -d --wait db      # Port belegt? POSTGRES_PORT + DATABASE_URL anpassen
npm run db:migrate && npm run db:seed
```

Für Tests **gegen das echte Backend** braucht es zusätzlich eine `.env.local` mit `NEXT_PUBLIC_USE_MOCKS=false`. Sie ist nötig, weil das committete `.env.development` den Dev-Modus sonst auf Mocks stellt.

```bash
npm run dev -- -p 3100
```

Unter Windows/Git Bash `npm run dev` verwenden, **nicht** `npx next dev`. Letzteres hängt in einer Fast-Refresh-Schleife fest.

## 2. Umgebungsvariablen (ohne Werte)

| Variable | Zweck |
|---|---|
| `DATABASE_URL`, `POSTGRES_PORT`, `APP_PORT` | Backend und DB |
| `MAX_ACTIVE_SESSIONS`, `SESSION_TTL_HOURS`, `SESSION_COOKIE_NAME` | Sessions. Für die Präsentation wurden bis zu 100 Sessions gewünscht. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | KI. Ohne Key: KI-Profil „übersprungen“, Matching meldet den fehlenden Schlüssel. |
| `TED_API_URL`, `TED_IMPORT_LIMIT` | TED-Import |
| `NEXT_PUBLIC_USE_MOCKS` | `true` = Mock-Backend im Browser; Produktion: `false` |
| `NEXT_PUBLIC_MOCK_PATHS` | einzelne Prozeduren mocken; **in Produktion leer** |
| `NEXT_PUBLIC_ALLOW_MOCK_OVERRIDE` | `?mock=1` als Notfallschalter pro Gerät (Standard `false`) |
| `NEXT_PUBLIC_MAX_ACTIVE_SESSIONS` | nur Anzeige des Limits |
| `NEXT_PUBLIC_ENABLE_LAB` | `/lab/*`-Entwicklerseiten in Produktion freischalten (Standard aus) |

`NEXT_PUBLIC_*` wird zur Build-Zeit eingebrannt.

## 3. Was funktioniert

| Bereich | Mock | Gegen echtes Backend |
|---|---|---|
| Landing `/` mit QR (dekodiert auf `https://foresight.maximwerner.de/join`) | ✔ | ✔ (statisch, keine Session) |
| `/join`: Session anlegen, Limit-Screen | ✔ | ✔ über `/api/session`; 429 → Limit-Screen |
| Onboarding: Firma → Analyse → Profil bestätigen → `/overview` | ✔ | ✔ `company.upsert` + `generateAiProfile`. Ohne Gemini-Key „Mit Ihren Angaben fortfahren“ (getestet). |
| `/overview`: KPIs, 3D-Diorama (Zonen aus CPV und Titel), beste Projekte | ✔ | Läuft, bleibt aber leer, solange es keine Matches gibt (Gemini nötig) |
| `/opportunities`: Liste, Filter, `?zone=`, Erststart (TED-Import → Matching) | ✔ | TED-Import ✔ (20–23 Ausschreibungen). Matching braucht Gemini (nicht getestet). |
| Karte (MapLibre, OpenFreeMap) | ✔ | Ausschreibungen nur mit **≈ NUTS-Regionspunkt** (Frontend-Übergangslösung), Firmen nur mit Preset-Koordinaten |
| Detail mit Anschreiben-Editor, Übernahme | ✔ | Übernahme ✔. Anschreiben/Checkliste brauchen Gemini. |
| `/acquisition`: Kanban mit 6 Status, Drag & Drop, Tastatur, mobil per Menü, Notizen, Kontakte | ✔ | create/move/note/contact ✔ (über `/lab/live-check` und SQL-Testdaten) |
| `/present`: Beamer mit Deutschlandkarte, 3 KPIs, Highlight neuer Firmen | ✔ (Demo) | ✘: Endpunkt fehlt. Zeigt ehrlich „Live-Daten sind noch nicht verfügbar“. Demo nur über `/present?demo=1` (gekennzeichnet). |

**Live-Adapter:** `src/shared/api/live/adapter.ts` übersetzt die UI-View-Models (`src/shared/view-models`) auf Elions Contracts (superjson, `/api/session`). Die Mappings stehen in `docs/frontend/BACKEND_HANDOFF.md`.

## 4. Noch Mock oder nur im Frontend gehalten

- `presentation.stats` gibt es noch nicht (Mock nur im Demo-Modus). Vorschlag mit Code: `docs/frontend/PROPOSAL_PRESENTATION_STATS.md`.
- Im Browser (localStorage) gespeichert, weil das Backend keine Felder dafür hat:
  - Suchradius
  - „Profil bestätigt“
  - bearbeitete Spezialisierungen
  - Kanban-Position
  - Erledigt-Status der Checkliste
- Eigene Fristen: Das Backend kennt sie nicht, sie sind deaktiviert. Kontakt-„Rolle“ wird auf `organisation` abgebildet.
- Koordinaten: NUTS-3-Regionspunkte (Eurostat GISCO) als gekennzeichnete Näherung.
- Score-Aufschlüsselung: Das Backend liefert keine. Die UI zeigt das ehrlich an.

## 5. Offene Backend-Abhängigkeiten (Priorität)

1. `GEMINI_API_KEY` setzen und Matching gegen echte Daten testen. Erst damit füllen sich Overview, Liste, Karte und Detail live.
2. `presentation.stats` als öffentlicher Endpunkt mit Cache. Vorschlag liegt vor.
3. Geocoding für Firma und Ausschreibungen (serverseitig) und `searchRadiusKm` persistieren.
4. KI-Profil asynchron mit Status und Queue bzw. Concurrency-Limit für bis zu 100 Sessions.
5. `opportunity.create` überschreibt vorhandene Notizen (Upsert). Das Frontend fängt das ab, sauberer wäre ein Fix im Backend.
6. Das 429-Response-Body soll das Limit enthalten. `imports.latest` und der Matching-Status als Endpunkte fehlen.
7. `vitest.config.ts`: Der Alias `new URL(...).pathname` bricht unter Windows. Lösung: `fileURLToPath`. Mit Windows-Alias laufen 61/61 Tests grün.

Details stehen in `docs/frontend/BACKEND_HANDOFF.md`, Abschnitte 7–9.

## 6. Prüfergebnisse (28.11.2026, auf `991419e`)

| Prüfung | Ergebnis |
|---|---|
| `npm run typecheck` | ✔ |
| `npm run lint` | ✔ |
| `npm test` | 58/58 Tests ✔. 1 Datei (`ted/normalize.test.ts`) scheitert **nur unter Windows** am Alias; mit Windows-Alias 61/61 ✔. |
| `npm run build` (Production) | ✔ |
| Playwright-Smoke (`scripts/e2e-smoke.mjs`, Mock, 390 und 1440) | 38/38 im besten Lauf. Ein Schritt ist gelegentlich flaky (siehe Bekannte Fehler 1). |
| Live-Smoke (`--live`, ohne Gemini) | Zuletzt am Vortag-Stand grün (Session, Onboarding-Fallback, TED-Import). Auf `991419e` nicht erneut gelaufen. |

## 7. Bekannte Fehler und Einschränkungen

1. **Kanban-Race:** Wird direkt nach einem Tastatur-Drag das Detail geöffnet, kann es kurz den alten Status zeigen, solange das Speichern noch läuft. Danach ist es korrekt.
2. **3D-Kartenansicht:** Unten links erscheint manchmal ein kleiner dunkler Keil (MapLibre).
3. **Mock-Zonen:** Die Lärmschutzwand (CPV 45234…) wird als Gleisbau einsortiert.
4. **`next-env.d.ts` ist getrackt**, wird aber bei jedem Build geändert. Vorschlag: aus dem Repo nehmen (steht bereits in `.gitignore`).
5. **3D-Performance auf echter GPU und Smartphones ist noch nicht gemessen.** Headless lief nur SwiftShader. Der Low-Quality-Fallback ist aktiv.

## 8. Bitte lokal testen (Elion)

1. Mit echtem Backend: `/join` auf dem Handy über die LAN-IP oder später über HTTPS. Bei LAN-IP ohne TLS prüfen, ob das `Secure`-Cookie gesetzt wird.
2. Onboarding mit und ohne Gemini-Key; danach `/overview`.
3. `/opportunities` → „Import starten“ → „Matching starten“ (mit Key). Dann Liste, Karte, Detail, Anschreiben.
4. „In Akquise übernehmen“ → Kanban verschieben → Notiz und Kontakt → Seite neu laden (Persistenz).
5. Sessionlimit (`MAX_ACTIVE_SESSIONS=2`) → dritter Browser sieht den Limit-Screen.
6. Nach dem Einbau von `presentation.stats`: `/present` mit mehreren Browser-Sessions.

## 9. Zusammenarbeit ab jetzt

- Neue Arbeit läuft auf Feature-Branches ab `main`.
- **Maxim:** Visuelles, UI/UX, 3D, Animationen, Mobile.
- **Elion:** Backend-Integration, funktionale Tests, Unternehmensanalyse, echte Daten, Matching, Live-Verbindungen, Persistenz.
- Ein Deployment auf STRATO gibt es erst nach dem gemeinsamen lokalen Test.
