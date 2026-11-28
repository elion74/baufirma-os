# Pitch – Ablauf am Beamer

## Vorbereitung (5 Minuten vorher)

1. Laptop am Beamer, Chrome oder Edge, Auflösung egal: Die Bühne ist 1920 × 1080 und wird mit schwarzen Rändern eingepasst (auch 1280 × 720 und 4K).
2. `https://foresight.maximwerner.de/pitch` öffnen. Die Seite lädt das 3D-Modell sofort im Hintergrund, Folie 05 ruckelt dann nicht.
3. `F` drücken → Vollbild. `Esc` beendet das Vollbild.
4. Optional Presenter-Ansicht: `N` öffnet `/pitch/notes` in einem zweiten Fenster (auf den Laptop-Bildschirm ziehen). Es folgt dem Deck automatisch und zeigt Notizen, die nächste Folie und eine Stoppuhr. Alternativ `/pitch?notes=1` als eigenes Fenster. Notizen erscheinen nie auf der Hauptbühne.
5. Einmal `→` und `R` drücken, um zu prüfen, dass der Clicker funktioniert.

## Steuerung

| Taste | Wirkung |
|---|---|
| `→` `↓` Leertaste `PageDown` Enter | weiter (erst Unterschritte, dann nächste Folie) |
| `←` `↑` `PageUp` Backspace | zurück |
| `1`–`8` | direkt zu Folie springen |
| `Home` / `End` | erste / letzte Folie |
| `R` | zurück auf Folie 1 |
| `F` | Vollbild an/aus |
| `H` | Fortschrittsbalken aus-/einblenden |
| `L` | Live-Ansicht `/present` im selben Tab (dunkle Überblende) |
| `N` | Notizfenster öffnen |

Presenter-Clicker senden `PageUp`/`PageDown` und funktionieren direkt. Es gibt kein Auto-Advance. Der Link `/pitch#/5` öffnet Folie 5, `/pitch#/5/3` den dritten Schritt.

## Run of Show (≈ 4–5 Minuten)

| Folie | Klicks | Inhalt |
|---|---|---|
| 01 Foresight | – | Logo, Satz, 3D-Modell dreht sich langsam |
| 02 Problem | 1 | Karten fliegen ein → „Die passenden gehen unter.“ |
| 03 Lösung | 1 | Aussortieren → Rangliste mit Scores (Beispiel) |
| 04 Wie es funktioniert | 2 | Profil → TED/Regelfilter/KI → Liste & Kanban |
| 05 Baustelle | 4 | Gesamtansicht → Hochbau → Brückenbau → Gleisbau → Tiefbau |
| 06 Technologie | 1 | Datenfluss → Stack |
| 07 Live-Demo | – | QR zeigen, 30–60 s warten, dann `L` |
| 08 Abschluss | – | nach der Demo: `8` drücken |

**Wann auf `/present` wechseln:** Auf Folie 07 die Leute scannen lassen. Sobald die ersten Teilnehmer drin sind, `L` drücken. Die Live-Ansicht zeigt dann die echte Karte. Zurück zum Deck mit Browser-Zurück, dann `8` für den Abschluss.

## Fallbacks

- **Kein WebGL / 3D hängt:** Das Deck zeigt automatisch ein statisches Bild des Modells. Folie 05 funktioniert trotzdem, nur ohne Kamerafahrt. Notfalls mit `6` überspringen.
- **Kein Internet:** Das Deck läuft vollständig offline (Schriften, Logo, QR lokal), sobald die Seite einmal geladen ist. Nicht neu laden. Nur `/present` und die Teilnehmer-Demo brauchen Netz. Dann auf Folie 07 bleiben, QR zeigen und die Demo vom Laptop aus erklären.
- **`/present` zeigt „Live-Daten sind noch nicht verfügbar“:** Das ist der ehrliche Hinweis, wenn der Statistik-Endpunkt fehlt. Dann `/present?demo=1` nur mit deutlichem Hinweis auf Demo-Daten zeigen oder direkt zum Abschluss.
- **Clicker reagiert nicht:** Einmal in das Fenster klicken (Fokus), dann Pfeiltasten.
- **Bewegungsreduktion:** Ist im System „Bewegung reduzieren“ aktiv, erscheinen alle Folien ohne Animation im Endzustand.
