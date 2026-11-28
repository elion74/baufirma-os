# Foresight Design System v2 – „Less, but better“

Ersetzt die v1-Richtung „Absteckung/Bauplan“ vollständig. Den archivierten Stand enthält der Branch `frontend/archive-plan-design`.

## Grundsätze

- Ruhig, hell, präzise. Qualität kommt aus Komposition, Typografie, Abständen und Details, nicht aus Dekoration.
- Jedes Element braucht eine Funktion. Wir verzichten auf Raster, dekorative Koordinaten, Kapitelnummern, Mono-Versalien, Strahlen-Symbole, Ticker und Flip-Counter.
- Kein AI-Slop: keine Verläufe, kein Glow, kein Glassmorphism, keine Bento-Wände, keine Sparkles, kein HUD, keine Marketingphrasen und nur wenige Badges.

## Tokens (`src/app/globals.css`)

| Rolle | Wert | Tailwind |
|---|---|---|
| Hintergrund App | `#fafaf9` | `bg-background` |
| Fläche/Karte | `#ffffff` | `bg-card` |
| Gedämpfte Fläche | `#f5f5f4` | `bg-muted` |
| Linie | `#e4e4e1` | `border-border` (sparsam, 1px) |
| Text | `#171717` | `text-foreground` |
| Sekundärtext | `#6e6e69` | `text-muted-foreground` |
| Anthrazit (dunkle Flächen) | `#1b1c1e` / `#242528` | `bg-anthracite`, `.dark` |
| **Akzent Verkehrsblau (RAL 5017)** | `#1f5fbf` (dunkel: `#5b8def`) | `bg-brand`, `text-brand`, `bg-brand-50`, `ring-ring` |
| Status Fehler / dringend | `#d93b30` | `text-danger` |
| Status Warnung / bald | `#d9a21b` | `text-warning` |
| Status Erfolg / ok | `#2e9d5b` | `text-success` |

Die alten Klassen (`text-ink`, `bg-paper`, `text-mark` …) sind auf v2-Werte gemappt und dienen nur noch als Übergang. **Neuer Code nutzt ausschließlich semantische Klassen.** Wer eine Datei anfasst, ersetzt die alten Klassen darin.

## Typografie

Die Schrift ist **Inter** (variabel, opsz → Display-Schnitt bei großen Größen; `font-sans`). Geist Mono kommt nur für IDs und Codes (TED-Nr., CPV) in Detailansichten zum Einsatz, sonst nirgends.

| Stufe | Größe / Gewicht / Laufweite |
|---|---|
| Display (Landing, Overview-Hero) | 48–56px / 600 / -0.02em |
| H1 | 28–32px / 600 / -0.02em |
| H2 | 20px / 600 / -0.01em |
| H3 | 16px / 600 |
| Body | 15px / 400, Zeilenhöhe 1.55 |
| Small/Meta | 13px / 400, `text-muted-foreground` |
| Label | 12px / 500, keine Versalien, kein Tracking |

- Zahlen (KPIs): eine Zahl groß (32–40px, 600, `tabular-nums`) mit 13px grauem Text darunter; höchstens 3–4 pro Reihe, keine Icon-Kacheln.

## Form

- Radius: Karten und Panels 8px (`rounded-lg`), Controls 6px (`rounded-md`), Diorama-Rahmen und Modals höchstens 12px, Pills nur für Status.
- Schatten: höchstens `shadow-sm` für schwebende Elemente (Popover, Drag). Karten kommen ohne Schatten aus, entweder mit 1px Border oder ohne (dann gegen `bg-muted`).
- Abstände folgen einem 4er-Raster. Seitenränder: 24px mobil, 32–40px Desktop. Abschnittsabstand 32–48px.
- Icons: lucide, 1.75px Strichstärke, 16–20px.

## Score

- Ein einheitlicher `MatchScore` aus Zahl und dünnem Fortschrittsbogen bzw. Balken.
- Farben: ≥ 80 Kobalt, 60–79 `foreground`, darunter `muted-foreground`, `null` als „–“ mit dem Text „nicht bewertet“.
- Keine Strahlen und keine Ticks.

## Status (Fristen)

Ein kleiner Punkt plus Text, ohne Rahmenbox:
- ≤ 7 Tage: `danger`
- ≤ 21 Tage: `warning`
- sonst: `muted-foreground`
- abgelaufen: durchgestrichen

## Motion

- 150–220 ms, `cubic-bezier(0.2, 0, 0, 1)`. Hover: Farbe oder Hintergrund, kein Skalieren.
- Seitenübergang: Opacity 0→1 plus translateY 4px.
- Zahlen zählen beim ersten Erscheinen in 600 ms hoch.
- Kein Scroll-Hijacking, keine Intros. `prefers-reduced-motion` schaltet alle Animationen aus.

## Navigation

| Ort | Aufbau |
|---|---|
| Desktop (ab 1024 px) | schmale linke Leiste: Logo, **Übersicht** (`/overview`), **Ausschreibungen** (`/opportunities`), **Akquise** (`/acquisition`); unten Profilbereich (Firma → `/onboarding?edit=1`) und Link **Live-Präsentation** (`/present`) |
| Mobil | Bottom-Navigation mit 3 Einträgen (Icon + Label), oben eine schlanke Kopfzeile mit Logo und Profil-Avatar |

## Sprache

- Deutsch, kurz und konkret, ohne Fachjargon auf der Oberfläche. Keine Floskeln.
- Unbekannte Werte heißen „Unbekannt“ oder „Nicht angegeben“.

## Referenzen & Begründung (Recherche 28.11.2026)

- **Linear:** Das Produkt dient selbst als Illustration. Neutral mit wenig Chrome-Farbe und hohem Inhaltskontrast. Icon und Label liegen auf einer Achse.
- **Vercel / Apple:** Kennzahlen stehen inline oder als große Zahl mit kleiner Caption statt als Stat-Kachel-Raster. Maximal zwei CTAs.
- **Stripe:** Abstände 4/8/16/24/32/48, 1px-Keylines, semantische Farben.
- **Mapbox Standard (monochrome/faded):** Die Basiskarte ist entsättigt, sodass nur die Daten Farbe tragen.
- **Awwwards „dreiraum“:** HDRI-Licht, AgX-Tonemapping, ein optionaler Blueprint-Toggle. Daran orientiert sich die Diorama-Anmutung.
- **Diorama-Look:**
  - Matte Materialien (Roughness 0,85–1) in drei Grauwerten. Der Akzent markiert nur die Auswahl.
  - Weiches Schlüssellicht mit PCFSoft-Schatten, Hemisphere-Füllung, AO.
  - Kein Bloom, keine Partikel, kein Glow, keine bunten Figuren.
  - Kamera mit niedrigem FOV (25–30°) und begrenzter Orbit-Steuerung.
- **Beamer:** Fließtext ≥ 28px, KPI-Zahlen 120–160px, höchstens 3 KPIs, 64px Sicherheitsrand, anthrazitfarbener Hintergrund. Zahlen zählen in 600–800 ms hoch.
