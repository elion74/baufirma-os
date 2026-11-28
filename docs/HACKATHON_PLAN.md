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
