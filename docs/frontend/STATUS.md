# Frontend-Status & Betrieb – Foresight

Branch: `frontend/main`. Enthält das gemergte Backend (`backend/mvp-foundation`, unverändert) und das komplette Frontend.

## Routen

| Route | Zweck | Session |
|---|---|---|
| `/` | Landing: 4-Kapitel-Story mit prozeduraler 3D-Baustelle (Desktop); Bautafel-Variante (Mobile, Reduced Motion, ohne WebGL) | legt **keine** an |
| `/join` | QR-Ziel: legt eine Session an und leitet weiter; Limit-Screen | legt an |
| `/onboarding` | 4 Schritte: Firma, Standort/Radius, Leistungen, KI-Analyse; `?edit=1` zum Bearbeiten | benötigt |
| `/opportunities` | Chancenliste mit Filtern, Liste/Karte (MapLibre 3D-Score-Säulen), First-Run (TED-Import → Matching) | benötigt |
| `/opportunities/[id]` | Schriftfeld-Detail, KI-Befund, Risiken, Anschreiben-Editor, Übernahme | benötigt |
| `/acquisition`, `/acquisition/[id]` | Kanban in 6 Phasen (dnd-kit, Tastatur, mobil per Menü); Notizen, Kontakte, KI-Checkliste | benötigt |
| `/present` | Beamer-Live-Modus „Der Plan wächst“: QR, Zähler, Netz, Spotlight; mobile Read-only-Ansicht | legt **keine** an |
| `/lab/*` | Entwicklerseiten (`scene`, `map`, `live-check`, `kanban-seed`) | – |

## Datenmodus

- **Mock** (`NEXT_PUBLIC_USE_MOCKS=true`, Standard in `.env.development`): Das Mock-Backend läuft im Browser. Szenarien: `?scenario=fresh|limit|error|empty|slow|firstrun|firstrun-fail`.
- **Live** (Standard im Production-Build): Der Adapter `src/shared/api/live/adapter.ts` übersetzt die UI-View-Models auf Elions tRPC-API (superjson) und `/api/session`.
- **Gemischt:** `NEXT_PUBLIC_MOCK_PATHS=presentation.stats` hält einzelne Prozeduren gemockt, solange der Backend-Endpunkt fehlt. `/present` zeigt dann „Demo-Daten“ an.
- **Notfall:** Ist `NEXT_PUBLIC_ALLOW_MOCK_OVERRIDE=true` gesetzt, schaltet `?mock=1` ein einzelnes Gerät auf Mocks um.

Lokal gegen das echte Backend:

```bash
docker compose up -d --wait db
npm run db:migrate && npm run db:seed
```

Danach `.env.local` mit `NEXT_PUBLIC_USE_MOCKS=false` anlegen (überschreibt `.env.development`) und `npm run dev` starten.

## Qualitätssicherung

- `npm run typecheck`, `npm run lint`, `npm test` (Formatter und Live-Mapping) und `npm run build` sind grün.
- Ausnahme: Elions `normalize.test.ts` scheitert unter Windows am Alias in `vitest.config.ts`. Das liegt nicht am Frontend.
- Visuelle Prüfung läuft über `scripts/shot.mjs` und `scripts/seed-shot.mjs`. Unter Git Bash mit `MSYS_NO_PATHCONV=1` ausführen.
- E2E: `scripts/e2e-smoke.mjs` (in Arbeit).

## Deployment-Hinweise (STRATO VPS, `foresight.maximwerner.de`)

- `next.config.ts` erzeugt `output: "standalone"`. Elions `Dockerfile` und `docker-compose.yml` bauen das gemeinsame Image.
- Build-ENV für die Demo:
  - `NEXT_PUBLIC_USE_MOCKS=false`
  - `NEXT_PUBLIC_MOCK_PATHS` leer lassen (keine simulierten Teilnehmer). `/present` zeigt ehrlich „Live-Daten noch nicht verfügbar“, bis R1 existiert. Eine Demo gibt es nur über `/present?demo=1`, klar gekennzeichnet.
  - `NEXT_PUBLIC_MAX_ACTIVE_SESSIONS=<Wert>` (nur Anzeige)
- `NEXT_PUBLIC_*` wird **zur Build-Zeit** eingebrannt. Wer den Modus ändern will, muss neu bauen.
- Eine optionale Notfall-Instanz mit Mocks (zweiter Container mit `NEXT_PUBLIC_USE_MOCKS=true`) bekommt einen eigenen QR-Code.
- Für die Demo mit Publikum: `MAX_ACTIVE_SESSIONS` (Backend-ENV) und `GEMINI_API_KEY` müssen gesetzt sein. Ohne Key wird die KI-Analyse als „aus Ihren Angaben“ übersprungen, und das Matching meldet den fehlenden Schlüssel.

## Offene Punkte an Elion

Die vollständige Liste steht in `BACKEND_HANDOFF.md`, Abschnitte 7–8. Wichtigste Punkte:

1. `presentation.stats` als öffentlicher Endpunkt (für den Beamer).
2. Koordinaten für Firmensitz und Ausschreibungen (Geocoding bzw. NUTS). Ohne sie bleiben Karte und Entfernung im Live-Modus leer.
3. `searchRadiusKm` serverseitig speichern.
4. KI-Profil asynchron mit Status, dazu Queue bzw. Nebenläufigkeitslimit für Gemini bei bis zu 100 Sessions.
5. `opportunity.create` darf vorhandene Notizen nicht überschreiben.
