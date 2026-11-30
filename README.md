# Foresight (Repository: baufirma-os)

> **Status: archiviert nach dem Hackathon (28.11.2026).** Letzter Produktionsstand: Tag `hackathon-2026-final`.
> Wiederinbetriebnahme: [`docs/RESTORE.md`](docs/RESTORE.md) · Architektur: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) ·
> Rückblick und Einschränkungen: [`docs/HACKATHON_RECAP.md`](docs/HACKATHON_RECAP.md) · Betrieb auf dem VPS: [`deploy/vps/`](deploy/vps/)

Foresight findet für Bauunternehmen passende öffentliche Ausschreibungen aus TED (Tenders Electronic Daily) und bewertet
sie mit Gemini: eigenes Unternehmen eingeben, KI-Profil, automatischer Import und Matching, 3D-Übersicht, Akquise-Kanban.
Dazu kommen ein Pitch-Deck, eine Live-Präsentation mit Deutschlandkarte und ein Control Room für das Team.

---

## Ursprüngliches Konzept (Baufirma OS)

## Projektidee

Baufirma OS ist eine selbst hostbare Webanwendung für Bauunternehmen. Sie hilft dabei, öffentliche Geschäftschancen zu finden, für das eigene Unternehmen zu bewerten und anschließend in einer Akquise-Pipeline weiterzuverfolgen.

Die Anwendung ist kein SaaS. Für den Hackathon greifen Teilnehmer per QR-Code auf eine eigene browserbasierte Session zu. Eine klassische Registrierung ist nicht erforderlich.

## Kernprozess

1. Unternehmen mit Name, Website, Standort und Leistungen erfassen.
2. Daraus ein strukturiertes Unternehmensprofil erzeugen.
3. Offene deutsche Bauausschreibungen aus TED importieren.
4. Unpassende Ausschreibungen regelbasiert vorfiltern.
5. Die relevantesten Ergebnisse per LLM bewerten.
6. Ergebnisse auf einer Karte und in einer Detailansicht zeigen.
7. Interessante Chancen in eine Akquise-Pipeline übernehmen.

## Module

### Chancen

- Manueller Import über die offizielle TED Search API
- Normalisierung und zentrale Speicherung der Ausschreibungen
- Unternehmensbezogenes Matching mit Score, Begründung, Risiken und Empfehlung
- Kartenansicht mit Standort, Entfernung und farblich markierten Chancen
- Detailansicht und editierbarer Entwurf für ein Anschreiben

Ein Anschreiben ersetzt nicht die formelle Angebotsabgabe über das vorgeschriebene Vergabeportal.

### Akquise

- Übernahme ausgewählter Chancen
- Kanban-Statusverwaltung
- Notizen, Ansprechpartner und Fristen
- Speicherung und Bearbeitung generierter Anschreiben
- KI-Checkliste zur Angebotsvorbereitung

## Hackathon-MVP

Priorität hat ein durchgängiger, vorführbarer Ablauf:

1. Browserbasierte Session und Firmen-Onboarding
2. Vorbereitete oder manuell importierte TED-Daten
3. Regelbasierte Vorfilterung und KI-Matching für maximal 10–20 Ergebnisse
4. Karten- und Detailansicht
5. Übernahme einer Chance in ein einfaches Kanban-Board
6. Docker-Deployment und mobil nutzbare Demo

3D-Effekte, ausgebaute Benutzerverwaltung und vollständige CRM-Funktionen sind nachrangig. Fehlende Daten werden als unbekannt behandelt und nicht erfunden.

## Tech-Stack

| Bereich | Technologie |
| --- | --- |
| Frontend | Next.js mit App Router |
| UI | Tailwind CSS, shadcn/ui |
| API | tRPC |
| Datenabruf | TanStack Query |
| Validierung | Zod |
| Datenbank | PostgreSQL |
| ORM | Drizzle |
| Authentifizierung | Serverseitig gespeicherte Sessions mit sicherem Browser-Cookie |
| KI | Gemini API mit `gemini-3.5-flash-lite` und Structured Outputs |
| Ausschreibungen | TED Search API |
| Karte | MapLibre GL JS, OpenStreetMap |
| 3D | Three.js, React Three Fiber |
| Kanban | dnd-kit |
| Betrieb | Docker Compose, VPS/Coolify |

## Architektur

Die Anwendung wird als modularer Monolith umgesetzt. Für das MVP sind keine Microservices, zusätzlichen Worker, Scheduler oder Redis vorgesehen.

```text
src/
├── app/
│   ├── onboarding/
│   ├── (dashboard)/
│   │   ├── opportunities/
│   │   └── acquisition/
│   └── api/
├── modules/
│   ├── auth/
│   ├── company/
│   ├── opportunities/
│   └── acquisition/
└── shared/
    ├── ai/
    ├── db/
    ├── geocoding/
    ├── ui/
    └── config/
```

## Zentrale Datenobjekte

- `users` und `sessions`
- `companies`
- `tenders`
- `matches`
- `opportunities`
- `contacts`
- `messages`
- `import_runs`

Ausschreibungen werden zentral gespeichert. Matching-Ergebnisse sind unternehmensbezogen. Duplikate beim Import müssen verhindert werden.

## Matching-Grundlage

Die erste, noch nicht validierte Gewichtung lautet:

| Kriterium | Gewicht |
| --- | ---: |
| Leistungsübereinstimmung | 40 % |
| Entfernung | 25 % |
| Technische Anforderungen | 20 % |
| Kapazität | 10 % |
| Bewerbungsfrist | 5 % |

Diese Gewichtung ist ein Ausgangspunkt und keine belegte fachliche Wahrheit. Regeln filtern zuerst; das LLM bewertet nur die verbleibenden Kandidaten mit einem strukturierten Ergebnis.

## Technische Leitlinien

- Externe Daten und LLM-Antworten immer mit Zod validieren.
- Unsichere oder fehlende Angaben sichtbar kennzeichnen.
- Keine erfundenen Koordinaten, Preise, Kontakte oder Anforderungen.
- API-Schlüssel ausschließlich über Umgebungsvariablen verwalten.
- Mobile Nutzung und ein stabiler Demo-Ablauf haben Vorrang vor visuellen Extras.
- Neue Architekturbausteine nur hinzufügen, wenn ein konkreter Bedarf besteht.

## Sessions und Teilnehmerlimit

- Jeder Teilnehmer erhält beim ersten Aufruf eine eigene Session im Browser.
- Die Session-ID wird in einem `HttpOnly`-, `SameSite`- und in Produktion `Secure`-Cookie gespeichert.
- Session- und Unternehmensdaten werden serverseitig in PostgreSQL gespeichert.
- Neue Sessions sind standardmäßig auf zehn Teilnehmer begrenzt.
- Das Limit wird über `MAX_ACTIVE_SESSIONS=10` konfiguriert.
- Ist das Limit erreicht, wird keine neue Session angelegt. Bereits angemeldete Teilnehmer können weiterarbeiten.
- Eine Session ist standardmäßig 24 Stunden gültig. Die Laufzeit wird über `SESSION_TTL_HOURS=24` konfiguriert.
- Abgelaufene Sessions zählen nicht zum Teilnehmerlimit und werden bei Session-Zugriffen beziehungsweise beim Anlegen neuer Sessions aus der Datenbank entfernt.

## KI-Modell

- Anbieter: Google Gemini
- Standardmodell: `gemini-3.5-flash-lite`
- Konfiguration: `GEMINI_MODEL=gemini-3.5-flash-lite`
- API-Schlüssel: `GEMINI_API_KEY`
- API: Gemini API mit Structured Outputs
- Einsatz: Unternehmensprofile, Matching, Anschreiben und Angebotschecklisten

Das Modell ist für kostensensitive Aufgaben mit hohem Volumen vorgesehen. Modellantworten werden serverseitig strukturiert validiert; Scores und fehlende Fakten dürfen nicht ungeprüft übernommen werden.

## 3D-Darstellung

Die Karte soll einen klaren visuellen Wow-Effekt bieten, ohne Bedienbarkeit oder mobile Leistung zu gefährden:

- Perspektivische Kartenansicht mit neig- und drehbarer Kamera
- Höhenanimierte, farbige Marker entsprechend dem Matching-Score
- Sichtbarer Firmenstandort und visualisierter Suchradius
- Sanfte Kamerafahrt zur ausgewählten Ausschreibung
- Detailansicht beim Auswählen eines Markers
- Reduzierte Effekte auf schwächeren Geräten und bei `prefers-reduced-motion`

MapLibre übernimmt Navigation und geografische Darstellung. Three.js beziehungsweise React Three Fiber wird nur für zusätzliche 3D-Elemente eingesetzt.

## Offene Entscheidungen

- Geocoding-Anbieter und Nutzungsgrenzen
- Verfügbarkeit und Qualität der benötigten TED-Felder

## Agent-Aufteilung

- Maxim: [Frontend-Orchestrator](prompts/MAXIM_FRONTEND_ORCHESTRATOR.md)
- Elion: [Backend-Orchestrator](prompts/ELION_BACKEND_ORCHESTRATOR.md)
- Gemeinsamer API-Vertrag: `src/shared/contracts/`

## Lokale Entwicklung

```bash
cp .env.example .env
docker compose up -d --wait db
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Wenn Port `5432` bereits belegt ist, kann der PostgreSQL-Port über `POSTGRES_PORT` geändert werden. `DATABASE_URL` muss dann denselben Host-Port verwenden.

Wichtige Backend-Endpunkte:

- `POST /api/session` – Session anlegen oder bestehende Session verwenden
- `GET /api/session` – Sessionstatus lesen
- `DELETE /api/session` – Session beenden
- `GET /api/health` – Datenbankstatus prüfen
- `/api/trpc/*` – typisierte Company-, Tender-, Matching- und Akquise-API

`docker compose up --build` führt ausstehende Migrationen vor dem App-Start automatisch aus.


## Deployment

Produktion (Docker Compose, Reverse Proxy, Umgebungsvariablen, Routen, QR-Code): siehe [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
Präsentation: [`docs/PITCH_GUIDE.md`](docs/PITCH_GUIDE.md) · Übergabe/Status: [`docs/HANDOFF.md`](docs/HANDOFF.md).
