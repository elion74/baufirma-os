# Integration Requirements – Frontend ↔ Backend (für Elion)

Stand: Planungsphase. Es existiert noch kein Code und kein `src/shared/contracts/`. Alles hier ist ein **Vorschlag**, kein Beschluss: Verträge werden gemeinsam festgelegt und nicht still geändert. Grundlage ist die README.md.

## 1. Datei-Zuständigkeiten (Kollisionsschutz)

| Pfad | Owner | Hinweis |
|---|---|---|
| `package.json`, Lockfile, `tsconfig`, `next.config`, ESLint, `.env.example` | Frontend-Scaffold (WP0); Elion reviewt | Deps nur über den Owner, `.env.example` append-only |
| `src/app/layout.tsx`, `src/app/providers.tsx`, `globals.css`, Tailwind, `components.json` | Frontend | |
| `src/app/api/trpc/[trpc]/route.ts`, `src/server/**`, `src/modules/*/server/**`, `src/shared/{db,ai,geocoding}` | Backend | Frontend fasst das nie an |
| `src/server/root.ts` (`export type AppRouter`) | Backend | Frontend legt nur **einmalig einen Stub** mit `NOT_IMPLEMENTED`-Prozeduren an, falls Elion noch keinen hat. Danach gehört die Datei Elion |
| `src/shared/contracts/**` | **gemeinsam** | Jeder PR braucht beide Reviews |
| `src/lib/trpc/{client,mock-link}.ts`, `src/modules/*/client/**`, `src/shared/ui/**` | Frontend | |

Abstimmen: Paketmanager (Vorschlag **pnpm**) und gleiche Major-Versionen von tRPC v11, TanStack Query v5 und Zod.

## 2. Wie das Frontend Mocks nutzt (keine Änderung am Backend nötig)

- Die UI ruft ausschließlich `trpc.<router>.<proc>.useQuery/useMutation` auf.
- Bei `NEXT_PUBLIC_USE_MOCKS=true` hängt in `providers.tsx` ein eigener `mockLink` statt `httpBatchLink`. Er beantwortet Pfade aus typisierten Fixtures. Die Typen kommen über `inferRouterOutputs<AppRouter>`, die Fixtures werden gegen die Zod-Schemas geparst.
- Pro Prozedur ist ein Fallback möglich: Fertige Prozeduren gehen live, fehlende laufen weiter über den Mock. So ist die Integration schrittweise möglich, ohne die UI umzubauen.

## 3. Vertragsentwurf (Pseudo-Zod, Feldnamen zur Abstimmung)

`null` bedeutet **unbekannt**. Das Frontend zeigt dann „unbekannt“ an und erfindet keine Werte.

```ts
// session.ts
SessionState = discriminatedUnion("status", [
  { status: "active", sessionId, expiresAt: Iso, hasCompany: boolean, companyId: string | null },
  { status: "limit_reached", maxActiveSessions: number },
  { status: "none" },
])
session.get() -> SessionState
session.create() -> SessionState            // Cookie setzt der Server

// company.ts
CompanyInput   = { name: string(min 2), website: url | null, location: string, services: string[](min 1) }
CompanyProfile = { companyId, name, website | null,
  location: { label, point: GeoPoint | null },
  locations: { label, point: GeoPoint | null }[],
  services: string[], specializations: string[],
  profileStatus: "pending" | "running" | "done" | "failed", profileError: string | null, updatedAt: Iso }
company.create(CompanyInput) -> { companyId }
company.get() -> CompanyProfile | null       // Frontend pollt, solange pending/running
company.update(Partial<CompanyInput & { services, specializations }>) -> CompanyProfile   // Nutzer bestätigt/korrigiert

// tenders / matches
Tender = { id, source: "TED", sourceUrl: url | null, title, description | null, buyer | null,
  cpvCodes: { code, label | null }[], locationLabel | null, point: GeoPoint | null,
  publicationDate: Iso | null, deadline: Iso | null, estimatedValue: { amount, currency } | null }
Match = { id, tenderId, tender: Tender, score: 0..100 | null,
  scoreBreakdown: { services, distance, technical, capacity, deadline: number | null } | null,
  reasoning: string | null, risks: string[],
  recommendation: "pursue" | "review" | "skip" | null,
  distanceKm: number | null, status: "rule_filtered" | "scored" | "failed" }
MatchFilters = { minScore?, maxDistanceKm?, deadlineFrom?, cpv?: string[], recommendation?: [], sort?: "score" | "deadline" | "distance" }
opportunities.listMatches(MatchFilters) -> { items: Match[], total, lastImport: ImportRun | null }
opportunities.getMatch({ id }) -> Match
opportunities.runMatching() -> { started: boolean }       // REQUEST: Trigger und Status

ImportRun = { id, status: "running" | "succeeded" | "failed", startedAt, finishedAt | null, fetched, inserted, duplicates, error | null }
imports.latest() -> ImportRun | null ; imports.trigger() -> ImportRun

// cover letter (README: „editierbarer Entwurf“)
CoverLetter = { id, matchId, body, generatedAt, updatedAt, isEdited }
coverLetter.generate({ matchId }) / get({ matchId }) -> CoverLetter | null / save({ id, body })

// acquisition.ts
OpportunityStatus = "new" | "qualifying" | "preparing_bid" | "submitted" | "won" | "lost"   // REQUEST: Spalten festlegen
Opportunity = { id, matchId, match: Match, status, position, notes: Note[], contacts: Contact[],
  deadlines: Deadline[], checklist: ChecklistItem[] | null, coverLetterId | null, createdAt, updatedAt }
Contact  = { id, name, role | null, email | null, phone | null }     // nur Nutzereingabe
Deadline = { id, label, dueAt, source: "tender" | "user" }
acquisition.list / get / createFromMatch (idempotent) / move({ id, status, position })
acquisition.addNote / addContact / addDeadline / toggleChecklistItem / generateChecklist
```

## 4. REQUESTS an Elion (über README hinaus)

| # | Bedarf | Warum | Priorität |
|---|---|---|---|
| R1 | `presentation.stats` als **publicProcedure**, 5–10 s gecacht | Beamer-Live-Modus | P2 |
| R2 | Ein Event-Feed `presentation.events({ since })`: neue Firma analysiert, neuer Match, neue Übernahme. Jeweils nur anonymisierte IDs, Region und Kategorien | Animationen „Knoten erscheint“ statt reiner Zähler | P2 (sonst diffen wir die Stats-Polls im Client) |
| R3 | Feste Spaltenliste `OpportunityStatus` | Kanban | P1 |
| R4 | Trigger und Status für `runMatching` | Fortschritt im UI | P1 |
| R5 | Fortschritt der Profilgenerierung über `profileStatus` (Polling reicht) | Visualisierung der Analyse | P0 |
| R6 | Demo-Seed: 15–30 echte TED-Ausschreibungen in DE mit Koordinaten (wo vorhanden) | Offline-fähige Demo, Mock-Realismus | P0 |
| R7 | Betriebsentscheidung `MAX_ACTIVE_SESSIONS` für die Präsentation (Standard 10) | Beim 11. Handy wäre sonst „limit_reached“ | vor der Generalprobe |
| R8 | Geocoding-Anbieter (README: offen) und Koordinaten der Firma im Profil | Radius, Entfernung, Karte | P1 |

Vorschlag für `PublicStats` (R1). Keine Namen, keine Websites, keine Session-IDs:

```ts
PublicStats = { activeSessions, maxActiveSessions, companies, tenders, scoredMatches, opportunities,
  companyNodes: { anonId, region /* Bundesland */, serviceCategories: string[] }[],
  tenderNodes:  { id, title, region | null, point: GeoPoint | null }[],   // TED ist öffentlich
  edges:        { companyAnonId, tenderId, score }[], generatedAt }
```

## 5. Konflikte zwischen Prompt-Wünschen und README (respektiert README)

1. **Sessionlimit 10 und Live-Publikum.** Das Frontend umgeht das Limit nicht. Es zeigt einen Limit-Screen „Demo voll, schau auf den Beamer“ und verweist auf ein nur lesbares `/present`. Ein höheres Limit ist eine ENV-Entscheidung (siehe R7).
2. **„Bestehendes Unternehmen auswählen“.** README sieht eine Eingabe von Name, Website, Standort und Leistungen vor, also keine Firmen-DB. Lösung: Demo-Presets (fiktiv bzw. anonymisiert) als Chips. Sie **befüllen nur das Formular**, danach läuft der normale `company.create`.
3. **News und „zukünftige Bauprojekte“** sind kein MVP. Einzige Quelle ist TED. Die Landingpage erzählt die Geschichte allgemein, behauptet aber keine Funktionen, die es nicht gibt.
4. **Matching-Gewichtung** wird im UI als „vorläufige Gewichtung“ gekennzeichnet (README: nicht validiert).
5. **Kontakte und Preise** werden nie aus dem LLM angezeigt, nur aus Nutzereingaben bzw. TED.
6. **3D:** Laut README ist 3D nachrangig, die Karte ist der primäre Wow-Ort. Die 3D-Landingpage läuft deshalb isoliert (P2) und blockiert den Kernablauf nie.
7. **Produktname:** README sagt „Baufirma OS“, der Prompt „Foresight“. Vorschlag: Produktmarke **Foresight**, das Repo bleibt Baufirma OS. Bitte bestätigen.

## 6. Änderungen v2 (nach Plan-Review)

- **Scaffold:** Es gibt **einen** gemeinsamen Scaffold-Commit bei T+0:10 mit pnpm, Next, tRPC v11, TanStack Query v5, einer festen Zod-Version und `output: "standalone"`.
- **Keine Frontend-Stubs in `src/server/**`.** Elion liefert bis T+0:30 das Skelett `src/server/{trpc,root}.ts`, in dem jede Contract-Prozedur `NOT_IMPLEMENTED` wirft. Pfade außerhalb der README-Struktur (`src/server`, `src/lib/trpc`) werden gemeinsam bestätigt.
- **Session-Cookie:** Der tRPC-Fetch-Adapter setzt `Set-Cookie` über `resHeaders`, sonst bekommt `/join` kein Cookie. **Nur `/join` legt eine Session an.** `/` und `/present` tun das nie, damit Beamer und Landing keine Plätze verbrauchen.
- **Contract-Korrekturen:**
  - `CompanyInput` und `CompanyProfile` bekommen `searchRadiusKm: number` (README: visualisierter Suchradius).
  - `OpportunityStatus` reduziert auf **5**: `new | qualifying | preparing_bid | submitted | closed` (won/lost als `outcome: "won" | "lost" | null`). Bitte bestätigen.
  - `estimatedValue` kommt **nur aus TED**, nie aus dem LLM.
  - `locations[]` und `specializations` sind als Vorschlag über die README hinaus markiert.
- **R2 (Event-Feed) entfällt.** Das Frontend diffed die `presentation.stats`-Polls.
- **R1 Privacy, verschärft:** `companyNodes` enthalten nur `{ anonId, bundesland, serviceClass }` (eine Klasse). `edges` haben **keinen Score**. Antworten werden 5–10 s gecacht und rate-limitiert.
- **Termine:**
  - Seed-Daten (R6) bis T+1:00.
  - Erster gemeinsamer Deploy auf der HTTPS-Domain bei T+3:00. Das `Secure`-Cookie funktioniert nicht über eine LAN-IP.
  - Vor der Demo werden die Sessions zurückgesetzt und `MAX_ACTIVE_SESSIONS` festgelegt.
- **Notfall:** Zusätzlich gibt es einen Mock-Build (`NEXT_PUBLIC_USE_MOCKS=true`) als zweiten Container bzw. eine zweite Route als Notfall-URL.
