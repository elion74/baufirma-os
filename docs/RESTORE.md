# Foresight wiederherstellen

Foresight wurde nach dem Hackathon (28.11.2026) archiviert. Der letzte Produktionsstand ist der Tag
`hackathon-2026-final` (Branch `main`). Diese Anleitung bringt die Anwendung auf einem neuen Linux-Server wieder
online. Lokale Entwicklung: Abschnitt 6.

Es gibt keine gesicherten Produktionsdaten: Teilnehmer, Unternehmensprofile und Analysen wurden bewusst gelöscht.
Eine neue Installation startet mit leerer Datenbank. TED-Ausschreibungen werden beim ersten Matching automatisch
importiert.

## 1. Voraussetzungen

- Linux-Server (getestet: Ubuntu 24.04), 2 CPU-Kerne, 2 GB RAM für Foresight, ca. 10 GB Speicher (Images und Build-Cache)
- Docker Engine ≥ 24 mit Compose v2, Git, `curl`, `openssl`, Node.js ≥ 22 (nur für das Hash-Skript des Team-Passworts)
- Ein Reverse Proxy mit HTTPS, Vorlage für Caddy: [`deploy/vps/Caddyfile.example`](../deploy/vps/Caddyfile.example)
- Domain mit A-Record (und optional AAAA-Record) auf die Server-IP
- Gemini-API-Key (Google AI Studio) mit gesetztem Budget bzw. Kontingent

Docker veröffentlicht Ports an der Firewall (ufw) vorbei. Deshalb sind App und Datenbank nur an `127.0.0.1` gebunden,
die Datenbank hat in Produktion gar keinen Host-Port.

## 2. Dateien auf dem Server

```bash
sudo mkdir -p /opt/foresight && cd /opt/foresight
git clone https://github.com/elion74/baufirma-os.git app
git -C app checkout hackathon-2026-final          # oder main
cp app/deploy/vps/compose.prod.yml .
sudo install -m 0755 app/deploy/vps/foresight /usr/local/bin/foresight
sudo install -d -m 0700 /etc/foresight
sudo install -m 0600 app/deploy/vps/foresight.env.example /etc/foresight/foresight.env
```

In `/etc/foresight/foresight.env` mindestens `POSTGRES_PASSWORD` (`openssl rand -hex 32`) und `PUBLIC_BASE_URL`
(z. B. `https://foresight.example.de`) setzen. Andere Pfade sind über `FORESIGHT_BASE` und `FORESIGHT_ENV`
einstellbar.

Empfohlen ist eine Log-Rotation für Docker in `/etc/docker/daemon.json`:
`{"log-driver":"json-file","log-opts":{"max-size":"10m","max-file":"3"},"live-restore":true}`

## 3. Erstes Deployment

```bash
foresight deploy hackathon-2026-final     # baut die Images, führt Migrationen aus, startet und prüft die Gesundheit
foresight status
```

Danach im Reverse Proxy die Domain auf `127.0.0.1:3000` zeigen lassen (Caddy: Block aus `Caddyfile.example`
übernehmen, Domain anpassen, `caddy validate`, dann neu laden).

## 4. Secrets setzen (interaktiv, nichts landet in der Shell-History)

```bash
foresight set-gemini-key       # prüft Key und Modell mit einem kostenlosen API-Aufruf, bevor er gespeichert wird
foresight set-team-password    # Team-Zugang für /present, /present/control, /pitch (mind. 12 Zeichen)
```

Ohne Team-Passwort bleiben die Präsentationsseiten gesperrt (fail closed). Ohne Gemini-Key funktioniert die App,
aber KI-Profil und Matching melden den fehlenden Schlüssel.

## 5. Abnahme

1. `curl https://<domain>/api/health` liefert `{"status":"ok","database":"reachable"}`.
2. `/present` ohne Login leitet auf `/team/login` um; `/lab/scene` liefert 404.
3. Im Control Room (`/present/control`) „Neue Präsentation vorbereiten“, QR-Code mit dem Handy scannen, Unternehmen
   eingeben. Der Teilnehmer erscheint im Control Room und auf der Karte, nach Analyse und Matching mit Treffern.
4. Lasten- und Kostenschutz: `GEMINI_MAX_CALLS_PER_HOUR`, `MAX_ACTIVE_SESSIONS` prüfen (siehe [`DEPLOYMENT.md`](DEPLOYMENT.md)).

Betrieb (Update, Backup, Rollback, Logs): `foresight help` bzw. [`DEPLOYMENT.md`](DEPLOYMENT.md), Abschnitt 8.

## 6. Lokale Entwicklung (Linux und Windows)

```bash
cp .env.example .env                  # NEXT_PUBLIC_USE_MOCKS=true = Oberfläche ohne Backend
docker compose up -d --wait db        # PostgreSQL 17 auf 127.0.0.1:5432 (POSTGRES_PORT bei Bedarf ändern)
npm ci
npm run db:migrate
npm run db:seed                       # synthetische Demo-Ausschreibungen
npm run dev
```

- Echtes Backend lokal: `.env.local` mit `NEXT_PUBLIC_USE_MOCKS=false` und `GEMINI_API_KEY` anlegen.
- Windows: PowerShell oder Git Bash mit Docker Desktop. Den Dev-Server mit `npm run dev` starten, nicht mit
  `npx next dev` aus Git Bash (Reload-Schleife). Die Vitest-Aliase funktionieren unter Windows.
- In `.env.local` muss jedes `$` im Team-Passwort-Hash als `\$` geschrieben werden (Next expandiert sonst).
- Prüfen: `npm run typecheck && npm run lint && npm test`.
