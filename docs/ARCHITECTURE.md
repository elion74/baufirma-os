# Architektur

Foresight findet für Bauunternehmen passende öffentliche Ausschreibungen aus TED und bewertet sie mit Gemini.
Modularer Monolith: eine Next.js-Anwendung (Oberfläche und API) mit PostgreSQL, betrieben per Docker Compose
hinter einem Reverse Proxy.

```
Browser ──HTTPS──▶ Caddy ──▶ Next.js-Server (App Router, tRPC, Route Handler) ──▶ PostgreSQL 17 (Drizzle)
                                   │                                    ├──▶ TED Search API (Ausschreibungen)
                                   │                                    └──▶ Gemini API (KI-Profil, Bewertung)
                                   └── Beamer / Control Room / Pitch (Team-Cookie)
```

## Technologien

| Bereich | Technik | Rolle |
|---|---|---|
| Oberfläche | Next.js 16 (App Router), React 19, Tailwind 4, Radix/shadcn | App, Onboarding, Dashboard, Akquise |
| API | tRPC 11 (superjson), Next Route Handler | typisierte API `/api/trpc/*`, Sessions `/api/session`, Team-Login `/api/team/*`, Health |
| Daten | PostgreSQL 17, Drizzle ORM und drizzle-kit | Schema `src/shared/db/schema.ts`, Migrationen `drizzle/` |
| KI | Gemini über `@google/genai` (`gemini-3.5-flash-lite`) | strukturierte JSON-Antworten, Prüfung mit Zod |
| Datenquelle | TED Search API v3 | öffentliche Ausschreibungen der EU, ohne Authentifizierung |
| 3D und Karten | Three.js, React Three Fiber, MapLibre, eigene Canvas-Deutschlandkarte | 3D-Übersicht, Ausschreibungskarte, Beamer |
| Animation | GSAP | Pitch-Deck, Übergänge |
| Drag and drop | dnd-kit | Akquise-Kanban |
| Betrieb | Docker Compose (`db`, `migrate`, `app`), Caddy | Container, HTTPS, Reverse Proxy |
| Tests | Vitest, Playwright (Skripte in `scripts/`) | Unit- und DB-Integrationstests, E2E |

## Module (`src/modules`)

- `auth`: anonyme Teilnehmer-Sessions (32-Byte-Token im HttpOnly-Cookie, in der DB nur der SHA-256-Hash),
  Teilnehmerlimit `MAX_ACTIVE_SESSIONS`.
- `company`: Unternehmensprofil, KI-Profil (`ai-profile-service.ts`), Offline-Geokodierung über PLZ/Ort.
- `tenders`: TED-Integration (`integrations/ted`), Import, Normalisierung, Kategorien.
- `matching`: Vorfilter ohne KI (`prefilter.ts`), Gemini-Bewertung (`service.ts`), Hintergrund-Warteschlange
  (`matching.autoStart`), Pipeline-Status.
- `opportunities`, `acquisition`: Geschäftschancen, Kanban, Kontakte, generierte Anschreiben.
- `events`, `team`: Präsentationssessions, Join-Tokens, Team-Zugang, Beamer- und Control-Room-API.
- `overview`, `landing`: Dashboard und 3D-Diorama (zeigt nur die vom Unternehmen gewählten Kategorien).
- `pitch`, `presentation`: Pitch-Deck, Beamer-Shell, Deutschlandkarte, Control Room.

Gemeinsame Verträge: `src/shared/contracts/*` (Zod), Kategorien `src/shared/categories.ts` und
`src/shared/tender-categories.ts`, Geodaten `src/shared/geo/` (GeoNames-PLZ, NUTS-Mittelpunkte, siehe `GEODATA.md`).

## Datenfluss

1. **TED-Import** (`POST https://api.ted.europa.eu/v3/notices/search`):
   `place-of-performance = DEU AND classification-cpv = 45* AND publication-date >= heute−1 Jahr AND
   deadline-receipt-tender-date-lot >= heute SORT BY publication-date DESC`, eine Seite mit `TED_IMPORT_LIMIT`
   (100) Bekanntmachungen. Neu importiert wird nur, wenn der Bestand leer oder älter als `TED_REFRESH_HOURS` ist;
   global läuft immer nur ein Import gleichzeitig. Gespeichert werden Veröffentlichungsnummer, Titel, Beschreibung,
   Auftraggeber, CPV, NUTS, Frist, Veröffentlichungsdatum, Link und Rohdaten. Als Ort dient der Mittelpunkt der
   NUTS-Region, nicht die genaue Baustelle.
2. **KI-Profil:** Gemini erhält nur die Eingaben (Name, Ort, Leistungen, Kapazität, Website nur als Angabe, sie wird
   nicht abgerufen). Unbekanntes kommt in `unknowns`.
3. **Vorfilter (ohne KI):** aus bis zu 200 offenen Ausschreibungen die besten N (Standard 10). Kriterien: Kategorie
   +40, Wortstämme bis +40, Entfernung ≤ 50/150/300 km +20/+12/+5, Bauleistung (CPV 45) +5, Frist unter 3 Tagen −10.
4. **Bewertung:** Gemini bewertet je Aufruf bis zu 5 Ausschreibungen einzeln mit einem Score von 0–100.
   Gewichtung: Leistungen 40 %, Entfernung 25 %, Technik 20 %, Kapazität 10 %, Frist 5 %. Ausgabe: `score`,
   `reason`, `matchingServices`, `risks`, `recommendation`. Ab Score 60 gilt eine Ausschreibung als passend, ab 80
   als sehr passend.
5. **Akquise:** Übernahme in das Kanban, Statuswechsel und Reihenfolge werden persistent gespeichert.

## Live-Präsentation

- `presentation_events` (höchstens eine offene Session), `event_participants` (anonyme Nummer je Session),
  `event_activity`, `presentation_state` (Modus pitch/invite/map/closing, Folie, Demo, Version).
- Beitritt über `/join?event=<token>` oder `/join` (ordnet der offenen Session zu). Geschlossene Sessions nehmen
  niemanden auf.
- Der Beamer (`/present`) fragt den Zustand etwa jede Sekunde ab, im selben Browser kommen Änderungen sofort per
  `BroadcastChannel("foresight-present")`. Der Beamer zeigt nur anonyme Labels und auf 0,1° gerundete Orte; Namen
  sieht ausschließlich der Control Room.
- Team-Zugang: scrypt-Passwort-Hash (`TEAM_PASSWORD_HASH`), HMAC-signiertes Cookie `foresight_team`
  (`TEAM_COOKIE_SECRET`, 12 h, SameSite=Strict). `src/proxy.ts` schützt `/present*` und `/pitch*`, `robots.ts` und
  `X-Robots-Tag` verhindern die Indexierung.

## Kostenschutz

- pro Session je 10 Minuten: Matching 3×, KI-Profil 5×, Anschreiben 10×, TED-Import 3×
- global: `GEMINI_MAX_CALLS_PER_HOUR`, `GEMINI_CONCURRENCY` gleichzeitige Aufrufe, Timeout `GEMINI_TIMEOUT_MS`,
  eine Wiederholung bei 429, 5xx oder Timeout
- Warteschlangen, Zähler und Limits liegen im Speicher und gelten für genau eine App-Instanz.
