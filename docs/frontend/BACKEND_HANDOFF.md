# Backend-Handoff – was das Frontend von Elion erwartet

Branch: `frontend/main`. Contract-Entwurf: `src/shared/contracts/`. **Bitte reviewen, nicht still ändern.** Breaking Changes kurz in diese Datei oder als PR-Kommentar.

## 1. So konsumiert das Frontend die API

- `src/shared/contracts/procedures.ts` ist der **Prozedur-Katalog**: Pfad → `{ type, input, output }`, alles als Zod-Schemas.
- Das Frontend nutzt den **untyped tRPC-v11-Client** (`createTRPCUntypedClient` + `httpBatchLink` auf `/api/trpc`). Es typisiert gegen den Katalog und **validiert jede Antwort clientseitig** mit dem Output-Schema. Ein Vertragsbruch fällt dadurch sofort auf (`CONTRACT_MISMATCH` in der Konsole).
- Router-Vorschlag, damit der Katalog 1:1 übernommen wird:
  ```ts
  import { procedures as p } from "@/shared/contracts";
  export const opportunitiesRouter = router({
    listMatches: sessionProcedure.input(p["opportunities.listMatches"].input)
      .output(p["opportunities.listMatches"].output).query(...),
  });
  // appRouter = router({ session, company, opportunities, imports, coverLetter, acquisition, presentation })
  ```
- **Kein Transformer** (kein superjson). Datumswerte sind ISO-Strings mit Offset (`new Date().toISOString()`).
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
