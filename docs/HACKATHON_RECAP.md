# Hackathon-Rückblick (28.11.2026)

Team: Elion (Backend, Daten, Matching), Maxim (UI/UX, 3D, Präsentation). Produkt: **Foresight**. Das Repository heißt
historisch `baufirma-os`.

## Stand am Ende

- Live unter `foresight.maximwerner.de` vom 28.11. bis zur Stilllegung am 30.11.2026. Letzter Produktions-Commit
  `422d608` (Tag `hackathon-2026-final`).
- Öffentlicher Ablauf: QR-Code → `/join` → eigenes Unternehmen eingeben (keine Beispielfirmen mehr) → KI-Profil →
  automatischer TED-Import und Matching → Übersicht mit 3D-Diorama der gewählten Kategorien → Ausschreibungsliste,
  Karte, Details → Akquise-Kanban.
- Team-Bereich: Pitch-Deck mit 10 Folien und Sprechernotizen, Beamer-Shell (Pitch → QR-Einladung → Live-Karte →
  Abschluss), Control Room mit Teilnehmerliste, Systemstatus und Präsentationssessions.
- Tests: Typecheck, Lint und 215 Unit-Tests (Vitest) grün. Vor dem Deploy ein Staging-E2E-Lauf mit echtem Gemini.

## Entscheidungen

- Anonyme Sessions statt Benutzerkonten, damit der Beitritt im Saal ohne Hürden funktioniert.
- Kostenschutz durch Limits je Session und global, damit der öffentliche Join-Flow keine unbegrenzten Gemini-Kosten
  erzeugt.
- Standorte offline (GeoNames-PLZ, NUTS-Mittelpunkte), kein externer Geocoder zur Laufzeit.
- Bewusst ehrliche Zustände: keine erfundenen Treffer, Demo-Modus nur sichtbar gekennzeichnet.

## Bekannte Einschränkungen

- TED enthält nur EU-weite Ausschreibungen oberhalb der Schwellenwerte. Nationale Portale (Bund, Länder, Kommunen)
  fehlen.
- Die Ausschreibungsorte sind Regionsmittelpunkte (NUTS), nicht die genaue Baustelle.
- Warteschlangen und Limits liegen im Speicher, deshalb gibt es nur eine App-Instanz.
- Nicht mehr erledigt: unabhängiges Design-Review, Feinschliff der App-Seiten, FPS-Messung der Karte bei 100 echten
  Teilnehmern, Tests auf echten Smartphones.
- Bewertungsqualität nicht systematisch an echten Unternehmen gemessen.

## Mögliche Erweiterungen

- weitere Datenquellen (Vergabeportale von Bund und Ländern, Kommunen) mit gemeinsamem Importformat
- Benutzerkonten und Teams, Benachrichtigung bei neuen passenden Ausschreibungen
- Bewertung der Treffer durch Nutzer als Rückkopplung für den Vorfilter
- Vergabeunterlagen (PDF) analysieren, Fristen- und Eignungs-Checkliste
- persistente Warteschlange (DB oder Redis) für mehrere Instanzen

## Branches

`main` (stabil, Tag `hackathon-2026-final`). Arbeitsbranches des Endspurts, alle in `main` integriert und als
Historie erhalten: `hackathon/base`, `hackathon/backend`, `hackathon/pitch`, `hackathon/present`, `hackathon/app`,
`release/hackathon`, `deploy/ai-rate-limits`, `archive/hackathon-final`.
