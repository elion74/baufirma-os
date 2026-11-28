# Pitch – Ablauf am Beamer

Deck: `src/modules/pitch/client/deck.tsx`, Folien und Notizen: `src/modules/pitch/slides.ts` (`PITCH_SLIDES`).
Die Bühne ist 1920 × 1080 und wird in jede Auflösung eingepasst (1280 × 720 bis 4K, schwarze Ränder bei anderem Seitenverhältnis).

## Vorbereitung (5 Minuten vorher)

1. Laptop am Beamer, Chrome oder Edge. `https://foresight.maximwerner.de/pitch` öffnen (Team-Anmeldung).
   Beide 3D-Szenen laden sofort im Hintergrund, spätere Folien ruckeln nicht.
2. `F` drücken → Vollbild. `Esc` beendet das Vollbild.
3. Presenter-Ansicht: `N` öffnet `/pitch/notes` in einem zweiten Fenster (auf den Laptop-Bildschirm ziehen).
   Sie folgt dem Deck (und `/present`) im selben Browser automatisch: Notizen, aktuelle und nächste Folie, Stoppuhr mit
   Soll/Ist, Folienliste zum Springen. Alternativ `/pitch?notes=1` (Notizen rechts neben der Bühne).
4. Clicker testen: einmal weiter, dann zweimal `R` (Neustart auf Folie 1).
5. In der Presenter-Ansicht beim ersten Satz „Start“ drücken (oder `S`).

## Steuerung

| Taste | Wirkung |
|---|---|
| `→` `↓` Leertaste `PageDown` Enter | weiter (erst Klick-Schritte, dann nächste Folie) |
| `←` `↑` `PageUp` Backspace | zurück (vorige Folie im fertigen Zustand) |
| Ziffern, dann Enter (z. B. `7` Enter, `1` `0` Enter) | direkt zu Folie N; `Esc` bricht ab |
| `Home` / `End` | erste / letzte Folie |
| `R` zweimal | Neustart auf Folie 1 (einmal `R` zeigt nur den Hinweis) |
| `F` | Vollbild an/aus |
| `H` | Fortschrittslinie aus-/einblenden |
| `L` | Live-Ansicht `/present` |
| `N` | Presenter-Ansicht öffnen |

Clicker senden `PageUp`/`PageDown` oder Pfeiltasten und funktionieren direkt. Kein Auto-Advance.
Direktlinks: `/pitch#/5` öffnet Folie 5, `/pitch#/5/3` deren dritten Schritt.

## Run of Show (≈ 5 Minuten, Summe der Sollzeiten 5:10)

| Folie | Klicks | Inhalt | Soll |
|---|---|---|---|
| 01 Foresight | – | 3D-Baumodell entsteht, Kernaussage | 0:20 |
| 02 Problem | 1 | Bekanntmachungen strömen ein → „Die passende geht unter.“ | 0:25 |
| 03 Datenquelle TED | 1 | Was TED ist, belegte Zahlen → unsere echte Abfrage filtert den Strom | 0:35 |
| 04 Das Unternehmen | 1 | Fünf Angaben → KI-Profil mit „unknowns“ | 0:25 |
| 05 Verarbeitung | 2 | Datenfluss → Vorfilter 200 → 10 → Gemini-Gewichte, Score | 0:50 |
| 06 Technik | – | Architektur mit Rollen und Datenfluss | 0:30 |
| 07 Ergebnis | 1 | Beispiel-Treffer → 3D-Übersicht fährt auf Tiefbau & Kanal | 0:30 |
| 08 Live | – | QR-Code, Teilnehmer scannen lassen, dann Übergabe | 1:00 |
| 09 Ausblick | 1 | Heute umgesetzt → als Nächstes möglich | 0:20 |
| 10 Abschluss | – | Modell, „Weniger suchen. Mehr bauen.“ | 0:15 |

**Live-Übergabe:** Auf Folie 08 scannen lassen. In `/present` übernimmt die Shell (Modus „invite“, dann Karte).
Allein mit `/pitch`: `L` wechselt zur Live-Ansicht. Zurück mit Browser-Zurück, dann `9` Enter für den Ausblick.

## Fallbacks

- **Kein WebGL:** Titel und Abschluss zeigen nur die Typografie, die Ergebnisfolie ein statisches Bild der 3D-Übersicht.
- **Kein Internet:** Das Deck läuft nach dem ersten Laden vollständig offline (Schriften, Logo, QR, 3D lokal). Nicht neu
  laden. Nur `/present` und die Teilnehmer-Demo brauchen Netz.
- **Clicker reagiert nicht:** Einmal in das Fenster klicken (Fokus), dann Pfeiltasten.
- **Bewegung reduzieren** (Systemeinstellung): Alle Folien erscheinen ohne Animation im Endzustand.

## Einbindung (Shell)

`<PitchDeck controlled slide={n} onSlideChange={…} joinUrl={…} qr={<svg …/>} hideChrome keyboard={false} />`.
Kontrolliert verwaltet das Deck nur die Klick-Schritte innerhalb einer Folie; Folienwechsel meldet es über
`onSlideChange`. `qr` (eigenes Element) hat Vorrang vor `qrSrc` (Bild-URL, Standard `/qr-join.svg`).
Synchronisierung im selben Browser: `BroadcastChannel("foresight-present")` mit `{ type: "slide", slide, step? }`.
