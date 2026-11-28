# Pitch – Sprechernotizen

Die Notizen stehen auch im Code (`src/modules/pitch/slides.ts`) und erscheinen in der Presenter-Ansicht (`/pitch?notes=1` oder Taste `N` → `/pitch/notes`). Auf der Hauptbühne werden sie nie angezeigt.

Alle Ausschreibungen, Scores und Firmen auf den Folien sind **Beispiele**. Echte Daten zeigt erst die Live-Demo.

## 01 Foresight

- Wir sind Foresight. Öffentliche Bauaufträge sind für viele Unternehmen ein großer Markt, aber schwer zu überblicken. Unsere Frage war einfach: Wie findet ein Bauunternehmen die Ausschreibung, die wirklich zu ihm passt?

## 02 Problem

1. **Karten fliegen ein.** Jeden Tag erscheinen neue öffentliche Ausschreibungen, europaweit gesammelt im TED-Portal. Jede hat CPV-Codes, Fristen, Lose, Orte und lange Leistungsbeschreibungen.
2. **„Die passenden gehen unter.“** Für ein mittelständisches Bauunternehmen heißt das: Jemand muss das alles von Hand sichten. Die passenden Ausschreibungen gehen in der Masse unter, oder die Frist ist schon vorbei, wenn man sie findet.

## 03 Lösung

1. **Aussortieren.** Foresight dreht das um. Statt dass das Unternehmen die Ausschreibungen durchsucht, prüft Foresight die Ausschreibungen gegen das Unternehmen. Was nicht passt, fällt weg.
2. **Rangliste.** Übrig bleiben wenige Ausschreibungen, sortiert nach Passung. Jede mit einem Score, einer Begründung und den Risiken. Die Zahlen hier sind ein Beispiel, die echten kommen gleich live.

## 04 Wie es funktioniert

1. **Unternehmen verstehen.** Name, Website, Standort und Leistungen reichen. Daraus erzeugt Gemini ein strukturiertes Profil, das der Nutzer bestätigt oder korrigiert.
2. **Ausschreibungen analysieren.** Wir importieren offene Bauausschreibungen über die offizielle TED Search API. Ein Regelfilter wählt Kandidaten vor, erst dann bewertet die KI die verbleibenden mit Score, Begründung und Risiken.
3. **Passende Chancen finden.** Die Treffer stehen sortiert in der Liste und auf der Karte. Interessante Chancen übernimmt man mit einem Klick in die Akquise, ein Kanban-Board mit Notizen, Kontakten, Anschreiben und Checkliste.

## 05 Die intelligente Baustelle

1. **Gesamtansicht.** Das ist unsere Baustellenwelt, das 3D-Modell aus der Übersicht. Jede Zone steht für einen Leistungsbereich. Wichtig: Es ist eine illustrative Miniaturwelt, keine echte Karte.
2. **Hochbau.** Ein Hochbau-Unternehmen sieht hier Ausschreibungen für Neubau und Rohbau. Das Beispiel zeigt den passenden CPV-Bereich.
3. **Brückenbau.** Ein Ingenieurbau-Betrieb sieht dagegen Brücken: Instandsetzung, Neubau, Bauwerksprüfung. Dieselbe Datenbasis, ganz andere Treffer.
4. **Gleisbau.** Für ein Gleisbau-Unternehmen zählen Gleiserneuerung und Bahnanlagen. In der App leuchten genau die Zonen auf, in denen es Treffer gibt.
5. **Tiefbau & Kanal.** Und der Kanalbauer sieht Tiefbau und Kanalsanierung. Das ist der Kern: Jedes Unternehmen bekommt seine eigene Sicht auf denselben Markt.

## 06 Technologie

1. **Datenfluss.** So läuft es technisch: TED Search API, dann Normalisierung und Duplikatschutz in PostgreSQL. Aus den Firmendaten erzeugt Gemini das Profil. Der Regelfilter reduziert die Kandidaten, Gemini bewertet sie mit Structured Outputs, validiert mit Zod. Am Ende Karte und Akquise.
2. **Stack.** Next.js mit tRPC, PostgreSQL mit Drizzle, Gemini mit Structured Outputs, MapLibre mit OpenStreetMap und Three.js für die Baustellenwelt. Ein modularer Monolith, selbst hostbar.

## 07 Live-Demo

- Jetzt sind Sie dran. Scannen Sie den QR-Code, legen Sie Ihr Unternehmen an und schauen Sie, welche Ausschreibungen Foresight für Sie findet. Mit der Taste L wechsle ich in die Live-Ansicht.

## 08 Abschluss

- Foresight bringt Unternehmen und Ausschreibungen zusammen, die zueinander passen. Weniger suchen, mehr bauen. Vielen Dank, wir freuen uns auf Ihre Fragen.
