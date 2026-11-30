# Deployment – Foresight auf dem Linux-VPS

> Kurzweg für einen neuen Server mit Betriebsskript (Deploy mit Backup, Health-Check und Rollback, Secrets
> interaktiv setzen): [`RESTORE.md`](RESTORE.md) und [`../deploy/vps/`](../deploy/vps/). Dieses Dokument beschreibt die
> Grundlagen (Compose, Variablen, Proxy, Routen).

Diese Anleitung ist so geschrieben, dass Claude (oder ein Mensch) die Anwendung auf einem frischen Linux-VPS selbstständig installieren und starten kann.

| | |
|---|---|
| Repository | `https://github.com/elion74/baufirma-os` (Branch `main`) |
| Ziel-Domain | `https://foresight.maximwerner.de` |
| Zielordner | `/opt/hackathon/foresight` |
| Stack | Docker Compose: `db` (PostgreSQL 17), `migrate` (Drizzle-Migrationen, einmalig), `app` (Next.js standalone, Port 3000) |

> **Wichtig:** Auf dem VPS laufen bereits andere Anwendungen. Ändere keine bestehenden Container, Ports, Proxy-Configs oder Zertifikate anderer Dienste. Lege nur neue, eigene Dateien an.

## 1. Voraussetzungen

- Docker Engine ≥ 24 und Docker Compose v2 (`docker compose version`)
- Git
- Ein Reverse Proxy mit HTTPS (Caddy, nginx oder Traefik), der bereits für andere Dienste läuft oder neu eingerichtet wird
- **HTTPS ist Pflicht.** Das Session-Cookie ist in Produktion `Secure`. Ohne TLS funktionieren Login (Session) und QR-Einstieg nicht.
- DNS: Der A-Record von `foresight.maximwerner.de` zeigt auf `217.160.75.41`.
- Freie lokale Ports für App und DB, zum Beispiel `3000` und `5432`. Vorher prüfen mit `ss -ltnp`. Ist ein Port belegt, `APP_PORT` bzw. `POSTGRES_PORT` anpassen.

## 2. Installation

```bash
sudo mkdir -p /opt/hackathon && sudo chown "$USER" /opt/hackathon
cd /opt/hackathon
git clone https://github.com/elion74/baufirma-os.git foresight
cd foresight
git checkout main && git pull
cp .env.example .env
```

Anschließend die `.env` anpassen (siehe Abschnitt 3) und starten:

```bash
docker compose up -d --build --wait
docker compose ps                    # db: healthy, migrate: exited (0), app: running
curl -s http://127.0.0.1:${APP_PORT:-3000}/api/health
# → {"status":"ok","database":"reachable"}
```

`--build` baut das Image. Dafür braucht der Build Internetzugang, unter anderem für `npm ci` und die Google-Fonts über `next/font`. Der `migrate`-Container führt alle Drizzle-Migrationen aus `drizzle/` aus, bevor `app` startet.

## 3. Umgebungsvariablen (`.env` im Projektordner, wird von Compose gelesen)

| Variable | Pflicht | Beispiel / Standard | Zweck |
|---|---|---|---|
| `POSTGRES_PASSWORD` | **ja (ändern!)** | langes Zufallspasswort | DB-Passwort; wird in `DATABASE_URL` für `app` und `migrate` eingesetzt. Standard `baufirma` nur für lokal. |
| `POSTGRES_PORT` | nein | `5432` | Host-Port der DB, **nur an 127.0.0.1 gebunden** |
| `APP_PORT` | nein | `3000` | Host-Port der App |
| `APP_BIND` | nein | `127.0.0.1` | Bind-Adresse der App. Hinter dem Reverse Proxy bleibt sie auf localhost. |
| `GEMINI_API_KEY` | für KI | – (Secret) | Ohne Key: Unternehmensanalyse wird „übersprungen“, Matching meldet den fehlenden Schlüssel, und es gibt keine Treffer. |
| `GEMINI_MODEL` | nein | `gemini-3.5-flash-lite` | |
| `GEMINI_MAX_CALLS_PER_HOUR` | nein | `1000` | Globales Kostenlimit: höchstens so viele Gemini-Aufrufe pro Stunde über alle Sessions, danach HTTP 429. |
| `MAX_ACTIVE_SESSIONS` | nein | `10` | Teilnehmerlimit. Für die Live-Präsentation höher setzen, z. B. `100`. Danach gibt es HTTP 429 und den Limit-Screen. |
| `SESSION_TTL_HOURS` | nein | `24` | |
| `SESSION_COOKIE_NAME` | nein | `baufirma_session` | |
| `TED_API_URL` | nein | `https://api.ted.europa.eu/v3/notices/search` | |
| `TED_IMPORT_LIMIT` | nein | `100` | Ausschreibungen je TED-Import (eine Seite, ~0,9 MB). |
| `TED_REFRESH_HOURS` | nein | `6` | `matching.autoStart` importiert nur, wenn keine offenen Ausschreibungen da sind oder der letzte erfolgreiche Import älter ist. Global serialisiert. |
| `GEMINI_CONCURRENCY` | nein | `4` | Gleichzeitige Gemini-Aufrufe über alle Sessions. Für 100 Teilnehmer ggf. `8`. |
| `GEMINI_TIMEOUT_MS` | nein | `25000` | Zeitlimit je Gemini-Aufruf; danach 1 Wiederholung bei 429/5xx/Timeout. |
| `MATCHING_CONCURRENCY` | nein | `4` | Gleichzeitig laufende Matching-Jobs (Hintergrund). |
| `PUBLIC_BASE_URL` | nein | `https://foresight.maximwerner.de` | Basis der Join-URL im QR-Code der Präsentationssession. |
| `TEAM_PASSWORD_HASH` | **für /present, /pitch** | – (Secret) | scrypt-Hash `scrypt$N$r$p$salt$hash`, siehe Abschnitt 6a. Fehlt er, ist der Team-Bereich gesperrt. |
| `TEAM_COOKIE_SECRET` | **für /present, /pitch** | – (Secret, ≥ 32 Zeichen) | HMAC-Schlüssel für das Team-Cookie. Wechsel meldet alle Team-Geräte ab. |
| `DATABASE_URL` | – | wird in `docker-compose.yml` gesetzt | Nur für Betrieb ohne Docker relevant |

Frontend-Variablen (`NEXT_PUBLIC_*`) werden **zur Build-Zeit** eingebrannt. Die `.env` steht in `.dockerignore`, darum gelten im Docker-Build die sicheren Standards:

- `NEXT_PUBLIC_USE_MOCKS`: nicht gesetzt, also **Live-Modus** gegen das echte Backend.
- `NEXT_PUBLIC_ALLOW_MOCK_OVERRIDE`: nicht gesetzt, also ist der Notfallschalter `?mock=1` deaktiviert.
- `NEXT_PUBLIC_ENABLE_LAB`: nicht gesetzt, also liefert `/lab/*` 404.

Secrets gehören nur in die `.env` auf dem Server, niemals ins Repository.

## 4. Reverse Proxy (HTTPS)

Die App lauscht standardmäßig auf `127.0.0.1:3000`. Es braucht keine WebSockets und keine besonderen Header außer den üblichen `X-Forwarded-*`.

**Caddy** (`/etc/caddy/Caddyfile`, eigenen Block **ergänzen**):

```
foresight.maximwerner.de {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3000
}
```

**nginx** (neue Datei `/etc/nginx/sites-available/foresight`, TLS z. B. per certbot):

```nginx
server {
    server_name foresight.maximwerner.de;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    listen 443 ssl; # certbot --nginx -d foresight.maximwerner.de
}
```

Danach `nginx -t && systemctl reload nginx` bzw. `systemctl reload caddy`. Einen bestehenden Proxy nicht neu starten, wenn ein Reload genügt.

## 5. Routen

| Route | Zugriff | Hinweis |
|---|---|---|
| `/` | öffentlich | Landing mit QR-Code |
| `/join` | öffentlich | Ziel des QR-Codes: legt die Session an (`POST /api/session`). Bei vollem Limit erscheint der Limit-Screen. |
| `/onboarding` | Session | Unternehmensanalyse |
| `/overview`, `/opportunities`, `/opportunities/[id]`, `/acquisition`, `/acquisition/[id]`, `/settings` | Session | Ohne Session leitet der SessionGuard nach `/join` weiter. Die Daten-APIs sind serverseitig `protectedProcedure`. |
| `/present`, `/present/*` | **Team** | Beamer und Control Room. Ohne Team-Cookie Weiterleitung auf `/team/login?next=…` (Next-Proxy `src/proxy.ts`), `X-Robots-Tag: noindex`. |
| `/pitch`, `/pitch/*` | **Team** | Pitch-Deck und Sprechernotizen, Schutz wie `/present` |
| `/team/login` | öffentlich, noindex | Team-Anmeldung |
| `POST /api/team/login`, `POST /api/team/logout` | öffentlich | Team-Cookie setzen bzw. löschen (10 Versuche je IP in 15 min) |
| `/robots.txt` | öffentlich | sperrt `/present`, `/pitch`, `/team`, `/api`, `/lab` |
| `/lab/*` | **in Produktion 404** | Entwicklerseiten |
| `GET /api/health` | öffentlich | Healthcheck (DB-Ping) |
| `GET/POST/DELETE /api/session` | öffentlich | Session-Cookie: HttpOnly, SameSite=Lax, Secure. `POST` akzeptiert optional `{ "event": "<join-token>" }` (Zuordnung zur offenen Präsentation). 429 enthält `maxActiveSessions`. |
| `/api/trpc/*` | Session | Company, Tender (inkl. TED-Import), Matching, Opportunity, Acquisition |
| `/api/trpc/team.*` | Team | Control Room und Beamer (siehe `docs/HACKATHON_PLAN.md`) |
| `/api/trpc/event.resolve` | öffentlich | ob ein Join-Token Teilnehmer annimmt (60 Abfragen/min je IP) |

Sicherheitshinweise:

- Kostenpflichtige Aktionen sind pro Session begrenzt (je 10 Minuten): Matching 3×, KI-Profil 5×, Anschreiben 10×, TED-Import 3×. Zusätzlich gilt das globale Limit `GEMINI_MAX_CALLS_PER_HOUR`. Bei Überschreitung antwortet die API mit `TOO_MANY_REQUESTS`. Die Zähler liegen im Speicher und gelten für genau eine App-Instanz.
- Der Demo-Modus von `/present?demo=1` nutzt ausschließlich lokale Beispieldaten im Browser. Es gibt keinen Server-Endpunkt und kein Schreiben in die DB.

## 6. Authentifizierung

Es gibt keine Benutzerkonten. Jeder Teilnehmer erhält beim Öffnen von `/join` eine anonyme Browser-Session. Der Token liegt im HttpOnly-Cookie, die Session in PostgreSQL. Sie gilt `SESSION_TTL_HOURS` lang. Abgelaufene Sessions zählen nicht zum Limit.

## 6a. Team-Zugang (Beamer, Control Room, Pitch)

1. Passwort-Hash erzeugen (Passwort ≥ 12 Zeichen, wird nur über stdin gelesen):

   ```bash
   read -rs PW; printf '%s' "$PW" | node scripts/team-password-hash.mjs; unset PW
   ```

2. In die `.env` auf dem Server eintragen. Der Hash enthält `$`, darum **in einfachen Anführungszeichen**
   (Docker Compose interpoliert sonst):

   ```
   TEAM_PASSWORD_HASH='scrypt$32768$8$1$…$…'
   TEAM_COOKIE_SECRET='<openssl rand -base64 48>'
   ```

   Für `next dev` mit `.env.local` die Dollarzeichen stattdessen als `\$` maskieren (Next expandiert Variablen,
   auch in einfachen Anführungszeichen).
3. `docker compose up -d app` und `/present` aufrufen: Weiterleitung auf `/team/login`, nach Anmeldung zurück.

Das Cookie `foresight_team` gilt 12 Stunden (HttpOnly, SameSite=Strict, Secure). Ein neues Passwort oder ein
neues Secret macht alle bestehenden Team-Cookies ungültig. Fehlt eine der Variablen, ist der Team-Bereich
gesperrt (die Teilnehmer-App bleibt nutzbar).

## 6b. Live-Präsentation: Ablauf im Betrieb

- Control Room: `team.events.prepare({ title })` legt eine neue, leere Session an (alte wird archiviert). Der QR-Code
  zeigt `PUBLIC_BASE_URL/join?event=<token>`.
- Teilnehmer: `/join?event=…` → Session → Unternehmen → KI-Profil → `matching.autoStart` (Hintergrund).
- `team.events.close()` nimmt keine neuen Teilnehmer mehr an; bestehende laufen weiter.
- Nach einem Neustart der App werden laufende Profil-/Matching-Schritte als „Unterbrochen“ markiert;
  Teilnehmer können sie neu starten.

## 7. QR-Code und Join-URL

- `public/qr-join.svg` ist **statisch** und kodiert `https://foresight.maximwerner.de/join`. Verwendet wird er auf der Landing, in `/present` und in `/pitch`.
- Bei einer anderen Domain muss der QR-Code neu erzeugt, committet und neu gebaut werden:

  ```bash
  npx --yes qrcode@1.5.4 -t svg -o public/qr-join.svg "https://<neue-domain>/join"
  ```

  Den sichtbaren URL-Text suchen und ersetzen: `grep -rn "foresight.maximwerner.de" src`.
- Danach den QR-Code mit dem Handy testen: Die Seite `/join` muss sich über HTTPS öffnen.

## 8. Betrieb

```bash
docker compose logs -f app          # Logs
docker compose ps                   # Status
git pull && docker compose up -d --build --wait   # Update (Migrationen laufen automatisch)
docker compose restart app          # Neustart
docker compose down                 # Stoppen (Daten bleiben im Volume postgres_data)
```

Backup der Datenbank:

```bash
docker compose exec db pg_dump -U baufirma baufirma > backup.sql
```

**Niemals** `docker compose down -v` ausführen, wenn die Daten erhalten bleiben sollen.

## 9. Abnahme nach dem Deployment

1. `curl https://foresight.maximwerner.de/api/health` liefert `ok`.
2. `/lab/scene` liefert 404.
3. Handy scannt den QR-Code auf `/`. Es öffnet sich `/join`, dann das Onboarding und die Übersicht.
4. `/opportunities`: zuerst „Import starten“ (TED), dann „Matching starten“. Das Matching braucht `GEMINI_API_KEY`.
5. „In Akquise übernehmen“, die Karte verschieben und die Seite neu laden. Der Status muss erhalten bleiben.
6. `/present` und `/pitch` auf dem Beamer-Laptop prüfen (`F` = Vollbild).

## 10. Lokal getesteter Stand (Production-Build in Docker)

Am 28.11.2026 lokal mit `docker compose up -d --build --wait` geprüft:

- Migrationen ✔, `/api/health` ✔.
- `/lab/*` liefert 404 ✔.
- Cookie `HttpOnly; SameSite=Lax; Secure` ✔.
- Sessionlimit liefert 429 ✔.
- Live-E2E ohne Gemini-Key: 26/26 ✔, inkl. echtem TED-Import mit 20 Ausschreibungen; ein zweiter Lauf erkannte alle 20 als Duplikate.
- KI-Analyse und Matching mit echtem Gemini-Key sind **nicht** getestet (kein Key vorhanden).
