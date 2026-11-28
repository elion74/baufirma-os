# Backend-Handoff – was das Frontend von Elion erwartet

Branch: `frontend/main`. Contract-Entwurf: `src/shared/contracts/`. **Bitte reviewen, nicht still ändern.** Breaking Changes kurz in diese Datei oder als PR-Kommentar.

## 1. So konsumiert das Frontend die API

> **Stand Integration (frontend/integration):** Der Abschnitt unten ist der ursprüngliche Vorschlag. Tatsächlich
> spricht das Frontend jetzt den **echten Router** an – über einen Live-Adapter (siehe Abschnitt 7). Der Katalog liegt
> in `src/shared/view-models/procedures.ts` (UI-seitig), der Backend-Vertrag bleibt `src/shared/contracts/`.

- `src/shared/view-models/procedures.ts` ist der **Prozedur-Katalog der UI**: Pfad → `{ type, input, output }`, alles als Zod-Schemas.
- Live-Pfad: `src/shared/api/live/adapter.ts` bildet jeden Katalog-Pfad auf REST `/api/session` und den typisierten tRPC-Client (`createTRPCClient<AppRouter>`, `httpBatchLink` + **superjson**) ab. `transport.ts` **validiert jede Adapter-Antwort** mit dem View-Model-Schema (`CONTRACT_MISMATCH` in der Konsole).
- Router-Vorschlag, damit der Katalog 1:1 übernommen wird:
  ```ts
  import { procedures as p } from "@/shared/contracts";
  export const opportunitiesRouter = router({
    listMatches: sessionProcedure.input(p["opportunities.listMatches"].input)
      .output(p["opportunities.listMatches"].output).query(...),
  });
  // appRouter = router({ session, company, opportunities, imports, coverLetter, acquisition, presentation })
  ```
- Transformer: **superjson** (wie `src/shared/api/trpc.ts`). Datumswerte sind ISO-Strings mit Offset.
- Prozeduren mit `z.void()`-Input werden ohne Input aufgerufen.
- Fehler nutzen die tRPC-Codes `UNAUTHORIZED`, `NOT_FOUND`, `BAD_REQUEST`, `TOO_MANY_REQUESTS`. Das Frontend zeigt sie über `data.code` an.

## 2. Sessions

- Nur `/join` ruft `session.create` auf. `/`, `/present` und Dashboard-Routen rufen nur `session.get` auf. Den Rest übernimmt `SessionGuard`.
- Das Cookie muss aus der tRPC-Antwort gesetzt werden (Fetch-Adapter `resHeaders` bzw. `createContext` mit `resHeaders`).
- Die API-Route wird über **dieselbe Origin** angesprochen: `https://foresight.maximwerner.de/api/trpc`.
- `session.get` muss bei fehlender Session `{ status: "none" }` liefern und **keinen Fehler werfen**.

## 3. Live-Präsentation: 100 Sessions und KI-Queue (Anforderung des Users)

- **Bitte prüfen**, ob `MAX_ACTIVE_SESSIONS=100` für die Präsentation tragbar ist. Das ist eine reine ENV-Entscheidung, das Frontend ändert keine Backend-Konfiguration.
- **KI-Last begrenzen** (Vorschlag):
  - Eine In-Process-Queue mit fester Nebenläufigkeit, z. B. `p-limit(4)` oder eine eigene Semaphore. Kein Redis, laut README.
  - Ein Cache pro `(tenderId, companyProfileHash)` für Matches.
  - Das Profil wird einmal pro Firma erzeugt.
- **Kein synchrones Warten auf Gemini im Request:**
  - `company.create` antwortet sofort mit `profileStatus: "pending"`. Das Frontend pollt `company.get` alle 1,2 s, solange `pending` oder `running` gilt.
  - Matching läuft analog über `opportunities.listMatches().matching.status`.
- Bei Überlast liefert das Backend `TOO_MANY_REQUESTS`. Das Frontend zeigt dann „Analyse in Warteschlange“ an.
- Wünschenswert: ein Queue-Hinweis im Profil, `queuePosition: number | null` (Feld noch NICHT im Vertrag, nur ein Vorschlag).

## 4. `presentation.stats` (öffentlich, ohne Session)

- Muss als `publicProcedure` laufen, mit 3–5 s Cache auf dem Server. Der Beamer pollt alle 4 s.
- Erlaubt sind nur anonymisierte Daten: `anonId`, `bundesland`, **eine** `serviceClass` und `createdAt`. Dazu Tender-Knoten (öffentliche TED-Daten) und Kanten mit `strong: boolean`, **ohne Score**.

## 5. Offene Punkte zur Bestätigung

| # | Punkt | Frontend-Annahme |
|---|---|---|
| 1 | Kanban-Status | `new, qualifying, preparing_bid, submitted, closed` und `outcome: won/lost/null` |
| 2 | `Match.opportunityId` | wird vom Backend mitgeliefert (Join auf opportunities) |
| 3 | `Tender.externalId` | TED-Publikationsnummer |
| 4 | `CompanyProfile.confirmed` | Nutzer hat das KI-Profil bestätigt |
| 5 | `searchRadiusKm` | im Onboarding gesetzt; Basis für Entfernungs-Score und Kartenradius |
| 6 | Geocoding | `location.point` ist `null`, wenn unbekannt; das Frontend kommt damit klar |
| 7 | TED-Seed | 15–30 echte DE-Bauausschreibungen mit `sourceUrl` für die Demo |

## 6. Deployment-Annahmen (STRATO VPS, `/opt/hackathon/foresight`)

- `next.config.ts` setzt `output: "standalone"`. Daraus ergibt sich das Docker-Image (`node .next/standalone/server.js`, `.next/static` und `public` mitkopieren). Dockerfile und Compose gehören laut Prompt zu Elions Bereich, das Frontend liefert nur zu.
- Build-ENV: `NEXT_PUBLIC_USE_MOCKS=false` für Produktion. Optional `NEXT_PUBLIC_MOCK_PATHS=presentation.stats`, falls ein Endpunkt noch fehlt.
- Notfall: `?mock=1` schaltet ein einzelnes Gerät per Cookie auf Mocks um.

## 7. Live-Adapter: Mapping-Entscheidungen (Frontend)

| View-Model-Pfad | Backend | Mapping / Annahme |
|---|---|---|
| `session.get/create` | `GET/POST /api/session` | `authenticated:false` → `none`; 429 → `limit_reached` (`maxActiveSessions` aus Body, sonst `NEXT_PUBLIC_MAX_ACTIVE_SESSIONS`, sonst 100 als Anzeigewert); `hasCompany/companyId` via `company.get` |
| `company.create` | `company.upsert` + `company.generateAiProfile` | `location` "80331 München" → `postalCode`+`city`; optionales `point` → `latitude/longitude`. KI-Profil wird im Client „fire and forget“ gestartet; Status in sessionStorage (`running` → `done`/`failed` + `profileError`, z. B. fehlender `GEMINI_API_KEY`) |
| `company.get/update` | `company.get/upsert` | `services` = Nutzer-Leistungen ∪ `aiProfile.services`; `specializations` aus `aiProfile`; `locations` = `aiProfile.regions` (nur Label, `point:null`). `searchRadiusKm` (Default 80), `confirmed`, manuell geänderte `specializations` → localStorage pro companyId. Stammdaten-Änderung startet die Profil-Erzeugung neu |
| `opportunities.listMatches/getMatch` | `matching.list` + `tender.list({limit:100,onlyOpen:false})` (+ `byId` für fehlende) + `opportunity.list` | Join clientseitig; `distanceKm` per Haversine nur wenn Firma **und** Ausschreibung Koordinaten haben; `recommendation`-Enum aus Score (≥72 pursue, ≥52 review, sonst skip), Backend-Freitext in `recommendationText`; `scoreBreakdown:null`; Filter/Sortierung clientseitig. Keine Matches → `items:[]`, `matching.status:"idle"` |
| `opportunities.runMatching` | `matching.run({limit:10})` | synchron; Status `done` mit `candidates=evaluated` |
| `imports.trigger/latest` | `tender.importFromTed({})` / — | `updatedCount` → `duplicates`; `latest` = `null` |
| `coverLetter.*` | `acquisition.messages/generateMessage/updateMessage` (kind `cover_letter`) | pro Opportunity; `generate` legt Opportunity bei Bedarf an; `subject` wird als erste Zeile „Betreff: …“ in `body` gezeigt und beim Speichern wieder abgetrennt |
| `acquisition.*` | `opportunity.list/create/update`, `acquisition.contacts/createContact/messages/generateMessage` | Match-Join (ohne Match-Datensatz: synthetischer Match `tender:<id>`, Score `null`, Status `rule_filtered`); Notizen = Zeilen `[ISO-Datum] Text` im Feld `notes`; `position` lokal; Kontakte: `role:null`, `organisation` aus Backend (UI-Rolle landet mangels Feld in `organisation`, wenn keine Organisation angegeben ist); Fristen nur TED-Frist; Checkliste = Zeilen der Nachricht kind `checklist`, Erledigt-Status lokal |
| `presentation.stats` | — | `NOT_SUPPORTED`; Deployment nutzt `NEXT_PUBLIC_MOCK_PATHS=presentation.stats` |

Prüfseite: `/lab/live-check` führt alle Schritte gegen das echte Backend aus (legt eine Session an!).

## 8. REQUESTs an Elion (Lücken aus der Integration)

| # | REQUEST | Warum / aktueller Workaround |
|---|---|---|
| R1 | **`presentation.stats`** als `publicProcedure` (siehe Abschnitt 4, Schema `src/shared/view-models/presentation.ts`) | fehlt; Beamer läuft per `NEXT_PUBLIC_MOCK_PATHS=presentation.stats` auf Mock |
| R2 | **`searchRadiusKm`** (int, 10–500) an `companies` + `companyInputSchema` | nur localStorage pro Gerät; Matching kennt den Radius nicht |
| R3 | **Geocoding serverseitig** (dringend): `latitude/longitude` für Ausschreibungen aus dem TED-Leistungsort (Adresse/PLZ, sonst NUTS-3) und für Firmen aus `postalCode/city` beim Import bzw. Upsert speichern. Importierte TED-Ausschreibungen haben heute **keine** Koordinaten | **Stopgap im Client:** NUTS-Code → GISCO-Label-Punkt der Region (`src/shared/api/live/nuts-de.ts`), Label „≈ Region DE232 (Regensburg, Kreisfreie Stadt)“; Entfernungen sind damit nur regionsgenau. Firmen ohne Koordinaten bleiben `null` (außer Preset-Punkt) |
| R4 | **`imports.latest`**: letzter Importlauf (`runId`, Status, Zeitpunkte, Zähler) lesbar machen | gibt `null` zurück |
| R5 | **`scoreBreakdown`** (services, distance, technical, capacity, deadline, je 0–100 oder null) im `matchAnalysisSchema` – der Prompt gewichtet bereits so | `null` |
| R6 | **Eigene Fristen** (Deadline-Tabelle oder `deadlines` an Opportunity) | `acquisition.addDeadline` wirft `NOT_SUPPORTED` |
| R7 | **429-Body von `POST /api/session`** um `maxActiveSessions` ergänzen | Anzeigewert 100 bzw. `NEXT_PUBLIC_MAX_ACTIVE_SESSIONS` |
| R8 | **Matching-Status**: asynchroner Lauf + Abfrage (`status`, `candidates`, `scored`, `updatedAt`) statt synchronem `matching.run` | Status nur im Tab bekannt (`running` während der Request läuft); `candidates` = offene Ausschreibungen aus `tender.list` (clientseitig gezählt, max. 100) |
| R9 | **`company.generateAiProfile` asynchron** (sofort antworten, Status `pending/running/done/failed` + Fehlertext am Company-Datensatz) | Client startet „fire and forget“, Status in sessionStorage; nach Reload > 2 min ohne Ergebnis → `failed` |
| R10 | **`opportunity.create` ist ein Upsert und überschreibt `notes` mit `null`** bei bestehender Chance | Adapter prüft vorher `opportunity.list` |
| R11 | Strukturierte **Notizen** (eigene Tabelle) statt Freitext ≤ 5000 Zeichen | Zeilenformat `[ISO] Text`; Limit wird clientseitig geprüft |
| R12 | Kontakt-**`role`** neben `organisation`; Checklisten-Einträge strukturiert inkl. `done`; Opportunity-**`position`** | lokal bzw. gemappt (siehe Abschnitt 7) |
| R13 | `opportunity.create` sollte `tender` mitliefern wie `list` | Adapter lädt neu |
| R14 | **vitest.config.ts**: `new URL("./src", import.meta.url).pathname` ergibt unter Windows `/C:/...` (mit Leerzeichen als `%20`) → Alias `@` kaputt. Fix: `fileURLToPath(new URL("./src", import.meta.url))` aus `node:url` | Adapter-Tests nutzen relative Importe |
| R15 | `npm run db:seed` (tsx) lädt `.env` nicht (`DATABASE_URL` undefined) – z. B. `tsx --env-file=.env` | lokal: `set -a; . ./.env; set +a` vor dem Seed |
| R16 | `.env.development` (eingecheckt) setzt `NEXT_PUBLIC_USE_MOCKS=true` und überstimmt `.env` in `next dev` | Live-Dev: `NEXT_PUBLIC_USE_MOCKS=false npm run dev` |

## 9. Geodaten-Attribution (Stopgap-Näherung)

- Quelle: Eurostat **GISCO, NUTS 2021**, Label-Punkte `NUTS_LB_2021_4326_LEVL_{1,2,3}` (nur DE: 16 NUTS-1, 38 NUTS-2, 401 NUTS-3),
  <https://gisco-services.ec.europa.eu/distribution/v2/nuts/>.
- Attribution: **© EuroGeographics für die Verwaltungsgrenzen**. Wiederverwendung mit Quellenangabe gemäß Eurostat-Copyright-Hinweis
  (<https://ec.europa.eu/eurostat/web/gisco/geodata/statistical-units>). Hinweis gehört in Impressum/Fußzeile der Karte, solange die Näherung aktiv ist.
- Verwendung: `approxFromNuts()` in `src/shared/api/live/mapping.ts` – nur wenn das Backend keine Koordinaten liefert; feinste Ebene zuerst
  (3 → 2 → 1), sonst `null`. Label-Punkte sind repräsentative Punkte innerhalb der Region, keine Flächenschwerpunkte und kein Leistungsort.
- Live-Datenbestand (23 Ausschreibungen, 28.11.2026): 23/23 auf NUTS-3 aufgelöst.
