# Hackathon-Endspurt: Arbeitsbereiche und Verträge

Stand 28.11.2026. Ziel: Live-Präsentation mit echten Teilnehmern, privater Control Room, hochwertiger Pitch und
dynamische 3D-Übersicht. Alle Branches gehen von `hackathon/base` ab. Integration über Pull Requests nach `main`.

## Gemeinsame Verträge (nur nach Absprache ändern)

- `src/shared/categories.ts`: zentrale Baukategorien (IDs = Zonen der 3D-Welt) und Zuordnung Leistung → Kategorie.
- `src/shared/contracts/presentation.ts`: Event, Präsentationszustand, Pipeline-Status, Control Room, Beamer, Systemstatus.

## tRPC-Prozeduren (Backend liefert, Frontend nutzt)

| Prozedur | Zugriff | Zweck |
|---|---|---|
| `event.resolve({ token })` | öffentlich | `{ accepting, title }`, ob ein Join-Token Teilnehmer annimmt |
| `company.pipelineStatus()` | Session | Status von KI-Profil und Matching des eigenen Unternehmens |
| `matching.autoStart()` | Session, limitiert | startet asynchron Import (falls nötig) und Matching; Status über `pipelineStatus` |
| `team.state.get()` / `team.state.set(patch)` | Team | Präsentationszustand (Modus, Folie, Demo) |
| `team.events.current()` / `team.events.list()` | Team | aktuelle bzw. alle Präsentationssessions |
| `team.events.prepare({ title })` | Team | schließt/archiviert die aktuelle Session und legt eine neue, leere offene an |
| `team.events.close()` | Team | aktuelle Session nimmt keine Teilnehmer mehr an |
| `team.participants()` | Team | Teilnehmerliste der aktuellen Session (privat) |
| `team.participants.exclude({ participantId, excluded })` | Team | Teilnehmer aus der Präsentation ausblenden |
| `team.beamer()` | Team | anonymisierte Daten für Karte, Kennzahlen und Aktivität |
| `team.system()` | Team | Systemstatus ohne kostenpflichtige Gemini-Testaufrufe |

Team-Anmeldung: `POST /api/team/login { password }` setzt das Cookie `foresight_team` (HMAC-signiert, HttpOnly, Secure,
SameSite=Strict). `POST /api/team/logout`. Die Seiten `/present`, `/present/*`, `/pitch` und `/pitch/*` leiten ohne
Team-Cookie auf `/team/login?next=…` um. Konfiguration nur über die Umgebungsvariablen `TEAM_PASSWORD_HASH` (scrypt)
und `TEAM_COOKIE_SECRET`. Zugangsdaten liegen nie im Code.

Join mit Event: `/join?event=<token>` → `POST /api/session { event: token }`. Ist die Session offen, wird der
Teilnehmer ihr zugeordnet (eindeutig je Benutzer und Session, keine Duplikate). Geschlossene oder unbekannte Tokens
werden still ignoriert: Die App bleibt nutzbar, der Teilnehmer erscheint aber in keiner Präsentation.

## Routen

| Route | Inhalt |
|---|---|
| `/present` | Beamer, gemeinsame Presentation Shell (Modi `pitch` → `invite` → `map` → `closing`), folgt dem Zustand |
| `/present/control` | Control Room (Laptop): Steuerung, Teilnehmer, Notizen, aktuelle und nächste Folie, Timer, Systemstatus |
| `/pitch` | Pitch-Deck für sich allein (dieselbe Komponente wie im Modus `pitch`) |
| `/pitch/notes` | Sprechernotizen, mit `/pitch` bzw. `/present` synchronisiert |

Synchronisierung: Der Server hält den Zustand (`team.state`), der Beamer fragt ihn etwa jede Sekunde ab.
Im selben Browser kommen Änderungen zusätzlich sofort per `BroadcastChannel("foresight-present")` an.

## Arbeitsbereiche (Dateibesitz)

| Bereich | Branch | Besitz |
|---|---|---|
| Backend & Plattform | `hackathon/backend` | `src/shared/db/**`, `drizzle/**`, `src/app/api/**`, `src/modules/auth/**`, `src/modules/team/**`, `src/modules/events/**`, `src/shared/ai/**`, `src/modules/matching/service.ts`, `src/modules/*/router.ts`, `src/shared/config/env.ts`, `src/shared/api/root.ts`, `src/shared/api/trpc.ts`, `src/proxy.ts`, `src/app/team/**`, `src/app/join/**` (Event-Parameter) |
| Präsentation & Control Room | `hackathon/present` | `src/modules/presentation/**`, `src/app/present/**`, `src/app/pitch/**` (Routing) |
| Pitch-Deck | `hackathon/pitch` | `src/modules/pitch/**`, `public/pitch/**` |
| App & 3D | `hackathon/app` | übrige UI: `src/modules/{overview,landing,opportunities,acquisition,company}/client/**`, `src/app/(dashboard)/**`, `src/app/onboarding/**`, `src/shared/ui/**`, `src/shared/api/live/**`, Favicon |

Pitch-Deck-Schnittstelle (Pitch liefert, Präsentation bindet ein):
`<PitchDeck slide={n} onSlideChange={(n) => …} controlled />` aus `src/modules/pitch/client/deck.tsx` sowie
`PITCH_SLIDES` (id, title, notes, durationSec) aus `src/modules/pitch/slides.ts`. Die Folie `live` endet mit dem Wechsel
in den Modus `invite`, den die Shell übernimmt.

## Backend-Architektur (Stand `hackathon/backend`)

### Abweichungen und Ergänzungen zum Vertrag

- `team.participants()` heißt **`team.participants.list()`**: tRPC erlaubt keinen Knoten, der zugleich Prozedur und
  Router ist (`team.participants.exclude` existiert daneben). Ausgabe unverändert `TeamParticipant[]`.
- `team.participants.exclude({ participantId, excluded })` antwortet mit `{ participantId, excluded }`.
- `team.events.prepare({ title? })`: Titel optional (Standard „Live-Präsentation“). `team.events.close()` liefert die
  Session (jetzt `closed`) oder `null`. `team.events.current()` = die einzige nicht archivierte Session (offen oder
  geschlossen) oder `null`.
- `matching.autoStart({ limit? })`: optional `limit` (1–20, Standard 10), Antwort = `PipelineStatus`. Idempotent:
  läuft schon ein Job, wird kein zweiter gestartet.
- `POST /api/session`: 429-Antwort enthält zusätzlich `maxActiveSessions`.
- Die Join-Seite bleibt beim Hinweis „Diese Präsentation ist bereits beendet“ stehen, bis der Teilnehmer
  „Foresight trotzdem nutzen“ wählt (Sie-Form wie die übrige App).
- Serverseitige Ausschreibungskategorie: `src/shared/tender-categories.ts` (`categoryOfTender`). Gegenüber
  `zones.ts` korrigiert (nur Haupt-CPV spezifisch, Sanitär/Heizung kein Tiefbau, Adressen im Titel kein
  Straßenbau). Das Frontend sollte darauf umstellen. NUTS-Tabelle liegt jetzt in `src/shared/geo/nuts-de.ts`
  (alter Pfad re-exportiert), Geokodierung in `src/shared/geo/index.ts` (nur Server, ~300 KB).

### Ablauf und Komponenten

| Baustein | Datei | Kurz |
|---|---|---|
| Team-Auth | `src/modules/team/auth.ts`, `src/proxy.ts`, `src/app/api/team/*` | scrypt + HMAC-Cookie, Proxy für `/present`, `/pitch` |
| Sessions/Events | `src/modules/events/service.ts` | max. eine offene Session (partieller Unique-Index), Beitritt mit Zeilensperre → lückenlose Nummern |
| Pipeline-Status | `src/modules/matching/pipeline.ts` (Tabelle `company_pipeline`) | Profil idle/running/done/error, Matching idle/queued/running/done/error |
| Jobs | `src/modules/matching/jobs.ts` | Profil-Job (geteilt je Firma), Matching-Warteschlange (`MATCHING_CONCURRENCY`) |
| Gemini | `src/shared/ai/gemini.ts`, `queue.ts`, `metrics.ts` | globale Warteschlange (`GEMINI_CONCURRENCY`, interaktiv vor Hintergrund), Timeout, 1 Retry, Kostenlimit |
| TED | `src/modules/tenders/integrations/ted/*` | serialisierter Import, Auffrischung nach `TED_REFRESH_HOURS` |
| Beamer/Control Room | `src/modules/team/service.ts` | feste Zahl an Abfragen, Beamer 1,5 s gecacht |
| Aktivitäten | Tabelle `event_activity` | echte Ereignisse: joined, profiled, matched (mit Anzahl), error |
| Neustart | `src/instrumentation.ts` | running/queued → error „Unterbrochen (Server-Neustart), bitte erneut starten.“ |

Lasttest (Dev, 100 Teilnehmer per DB-Insert, 6 Treffer je Teilnehmer): `team.beamer` ~0,2 s ungecacht, 56 KB,
`team.participants.list` ~0,06 s; 100 parallele Beitritte ohne doppelte Nummern.
