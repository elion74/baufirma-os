# Vorschlag: `presentation.stats` (öffentliche tRPC-Prozedur)

Status: Vorschlag des Frontends an Elion (Backend-Owner). Es sind noch keine Backend-Dateien geändert.
Ziel: Die Beamer-Ansicht `/present` soll echte Live-Daten statt `NOT_SUPPORTED` erhalten. Die Ausgabe entspricht **exakt** dem View-Model `PublicStats` (`src/shared/view-models/presentation.ts`).

Annahmen sind mit **[A]** markiert.

## Datenschutz-Regeln (verbindlich)

- Keine Namen, Websites, Straßen, Städte, Session- oder User-IDs und keine Scores pro Firma.
- `anonId` ist ein HMAC der Company-UUID. Er bleibt stabil zwischen Polls, damit das Frontend neue Firmen per Diff erkennt, lässt sich aber nicht auf die UUID zurückführen.
- `createdAt` wird auf die Minute abgerundet.
- Kanten tragen nur `strong` (Score ≥ 80) und keine Zahl.

## 1. Vertrag – `src/shared/contracts/presentation.ts`

```ts
import { z } from "zod";

const isoDateTime = z.string().datetime({ offset: true });

export const publicStatsSchema = z.object({
  activeSessions: z.number().int(),
  maxActiveSessions: z.number().int(),
  companies: z.number().int(),
  tenders: z.number().int(),
  scoredMatches: z.number().int(),
  opportunities: z.number().int(),
  companyNodes: z.array(
    z.object({
      anonId: z.string().min(1),
      bundesland: z.string().nullable(),
      serviceClass: z.string().nullable(),
      createdAt: isoDateTime,
    }),
  ),
  tenderNodes: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      region: z.string().nullable(),
      point: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable(),
    }),
  ),
  edges: z.array(z.object({ companyAnonId: z.string().min(1), tenderId: z.string().min(1), strong: z.boolean() })),
  generatedAt: isoDateTime,
});

export type PublicStatsContract = z.infer<typeof publicStatsSchema>;
```

In `src/shared/contracts/index.ts` ergänzen: `export * from "./presentation";`

## 2. Repository – `src/modules/presentation/repository.ts`

```ts
import { and, count, desc, gt, gte, inArray } from "drizzle-orm";
import { getDatabase } from "@/shared/db/client";
import { companies, matches, opportunities, sessions, tenders } from "@/shared/db/schema";

/** Firmen gelten als „live“, wenn ihr User eine nicht abgelaufene Session hat. [A] */
export async function loadPresentationRows(now: Date) {
  const db = getDatabase();
  const activeUserIds = db
    .selectDistinct({ id: sessions.userId })
    .from(sessions)
    .where(gt(sessions.expiresAt, now));

  const [[active], [companyCount], [tenderCount], [matchCount], [oppCount]] = await Promise.all([
    db.select({ value: count() }).from(sessions).where(gt(sessions.expiresAt, now)),
    db.select({ value: count() }).from(companies).where(inArray(companies.userId, activeUserIds)),
    db.select({ value: count() }).from(tenders),
    db.select({ value: count() }).from(matches),
    db.select({ value: count() }).from(opportunities),
  ]);

  const companyRows = await db
    .select({ id: companies.id, postalCode: companies.postalCode, services: companies.services, createdAt: companies.createdAt })
    .from(companies)
    .where(inArray(companies.userId, activeUserIds))
    .orderBy(desc(companies.createdAt))
    .limit(200); // Obergrenze für den Beamer [A]

  const companyIds = companyRows.map((c) => c.id);
  const edgeRows = companyIds.length
    ? await db
        .select({ companyId: matches.companyId, tenderId: matches.tenderId, score: matches.score })
        .from(matches)
        .where(and(inArray(matches.companyId, companyIds), gte(matches.score, 50))) // nur relevante Treffer [A]
    : [];

  const tenderIds = [...new Set(edgeRows.map((e) => e.tenderId))];
  const tenderRows = tenderIds.length
    ? await db
        .select({ id: tenders.id, title: tenders.title, lat: tenders.latitude, lng: tenders.longitude })
        .from(tenders)
        .where(inArray(tenders.id, tenderIds))
    : [];

  return {
    activeSessions: active?.value ?? 0,
    companies: companyCount?.value ?? 0,
    tenders: tenderCount?.value ?? 0,
    scoredMatches: matchCount?.value ?? 0,
    opportunities: oppCount?.value ?? 0,
    companyRows,
    edgeRows,
    tenderRows,
  };
}
```

**[A]** `tenderNodes` enthält nur Ausschreibungen, die mindestens eine Kante haben. So bleibt die Antwort klein. Sollen alle offenen Ausschreibungen als Punkte erscheinen, reicht eine zusätzliche Abfrage mit `limit(300)`. `scoredMatches` und `opportunities` zählen global. Sollen sie nur aktive Firmen betreffen, filtert man wie bei `companies`.

## 3. Service – `src/modules/presentation/service.ts`

```ts
import { createHmac, randomBytes } from "node:crypto";
import { getServerEnv } from "@/shared/config/env";
import type { PublicStatsContract } from "@/shared/contracts";
import { loadPresentationRows } from "./repository";

/** [A] Optionales Env PRESENTATION_ANON_SALT. Fehlt es, gilt ein Zufallswert pro Prozess (anonIds wechseln dann beim Neustart). */
const SALT = process.env.PRESENTATION_ANON_SALT ?? randomBytes(16).toString("hex");
const anonId = (companyId: string) => createHmac("sha256", SALT).update(companyId).digest("base64url").slice(0, 12);

const floorToMinute = (d: Date) => new Date(Math.floor(d.getTime() / 60_000) * 60_000).toISOString();

/** PLZ-Leitregion (2 Stellen) → überwiegendes Bundesland. Grenzregionen sind ungenau. [A] */
const PLZ2: Array<[number, number, string]> = [
  [1, 2, "Sachsen"], [3, 3, "Brandenburg"], [4, 4, "Sachsen"], [6, 6, "Sachsen-Anhalt"], [7, 7, "Thüringen"],
  [8, 9, "Sachsen"], [10, 13, "Berlin"], [14, 16, "Brandenburg"], [17, 19, "Mecklenburg-Vorpommern"],
  [20, 22, "Hamburg"], [23, 25, "Schleswig-Holstein"], [26, 27, "Niedersachsen"], [28, 28, "Bremen"],
  [29, 31, "Niedersachsen"], [32, 33, "Nordrhein-Westfalen"], [34, 36, "Hessen"], [37, 38, "Niedersachsen"],
  [39, 39, "Sachsen-Anhalt"], [40, 48, "Nordrhein-Westfalen"], [49, 49, "Niedersachsen"],
  [50, 53, "Nordrhein-Westfalen"], [54, 56, "Rheinland-Pfalz"], [57, 59, "Nordrhein-Westfalen"],
  [60, 65, "Hessen"], [66, 66, "Saarland"], [67, 67, "Rheinland-Pfalz"], [68, 79, "Baden-Württemberg"],
  [80, 87, "Bayern"], [88, 89, "Baden-Württemberg"], [90, 97, "Bayern"], [98, 99, "Thüringen"],
];
export function bundeslandFromPostalCode(plz: string | null): string | null {
  const m = plz?.trim().match(/^(\d{2})\d{3}$/);
  if (!m) return null;
  const p = Number(m[1]);
  return PLZ2.find(([a, b]) => p >= a && p <= b)?.[2] ?? null;
}

/** Erste Leistung, die eine grobe Klasse trifft. Sonst null (nicht raten). */
const CLASSES: Array<[RegExp, string]> = [
  [/gleis|bahn|weiche/i, "Gleisbau"],
  [/stra(ß|ss)e|asphalt|fahrbahn|verkehrsweg/i, "Straßenbau"],
  [/br(ü|ue)cke|ingenieurbau|stahlbeton|tunnel/i, "Ingenieurbau"],
  [/kanal|tiefbau|leitung|erdbau|entw(ä|ae)sserung/i, "Tiefbau"],
  [/sanierung|instandsetzung|modernisierung/i, "Sanierung"],
  [/hochbau|rohbau|neubau|geb(ä|ae)ude|schule|wohnbau/i, "Hochbau"],
];
export function serviceClass(services: string[]): string | null {
  for (const s of services) for (const [re, cls] of CLASSES) if (re.test(s)) return cls;
  return null;
}

export async function buildPublicStats(now = new Date()): Promise<PublicStatsContract> {
  const r = await loadPresentationRows(now);
  const ids = new Map(r.companyRows.map((c) => [c.id, anonId(c.id)]));
  return {
    activeSessions: r.activeSessions,
    maxActiveSessions: getServerEnv().MAX_ACTIVE_SESSIONS,
    companies: r.companies,
    tenders: r.tenders,
    scoredMatches: r.scoredMatches,
    opportunities: r.opportunities,
    companyNodes: r.companyRows.map((c) => ({
      anonId: ids.get(c.id)!,
      bundesland: bundeslandFromPostalCode(c.postalCode),
      serviceClass: serviceClass(c.services),
      createdAt: floorToMinute(c.createdAt),
    })),
    tenderNodes: r.tenderRows.map((t) => ({
      id: t.id,
      title: t.title,
      region: null, // [A] später optional: NUTS-3-Name aus tenders.nutsCodes
      point: t.lat != null && t.lng != null ? { lat: t.lat, lng: t.lng } : null,
    })),
    edges: r.edgeRows.map((e) => ({ companyAnonId: ids.get(e.companyId)!, tenderId: e.tenderId, strong: e.score >= 80 })),
    generatedAt: now.toISOString(),
  };
}

/* ── 4-s-Cache im Speicher (pro Prozess), gleichzeitige Anfragen teilen sich ein Promise ── */
const TTL_MS = 4_000;
let cached: { at: number; value: PublicStatsContract } | null = null;
let inflight: Promise<PublicStatsContract> | null = null;

export function getPublicStatsCached(): Promise<PublicStatsContract> {
  if (cached && Date.now() - cached.at < TTL_MS) return Promise.resolve(cached.value);
  inflight ??= buildPublicStats()
    .then((value) => {
      cached = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
```

## 4. Router – `src/modules/presentation/router.ts`

```ts
import { publicStatsSchema } from "@/shared/contracts";
import { createTRPCRouter, publicProcedure } from "@/shared/api/trpc";
import { getPublicStatsCached } from "./service";

export const presentationRouter = createTRPCRouter({
  stats: publicProcedure.output(publicStatsSchema).query(() => getPublicStatsCached()),
});
```

## 5. Einhängen – `src/shared/api/root.ts`

```ts
import { presentationRouter } from "@/modules/presentation/router";
// …
export const appRouter = createTRPCRouter({
  acquisition: acquisitionRouter,
  company: companyRouter,
  matching: matchingRouter,
  opportunity: opportunityRouter,
  presentation: presentationRouter,
  tender: tenderRouter,
});
```

Der Transformer ist wie überall superjson. Die Ausgabe enthält nur Strings, Zahlen und Booleans und kommt deshalb unverändert an.

## 6. Last und Rate-Limit

- Der Beamer pollt alle 4 s, Handys auf `/present` ebenfalls. Durch den Cache läuft höchstens **ein Satz DB-Abfragen pro 4 s und Prozess**, egal wie viele Clients pollen.
- `createTRPCContext` liest bei jedem Request mit Cookie die Session und schreibt `lastSeenAt`. Für diese öffentliche Route ist das unnötig. **[A]** Es wird akzeptiert, alternativ kann der Kontext für `presentation.*` die Session-Abfrage auslassen.
- Rate-Limit empfohlen am Reverse-Proxy, zum Beispiel etwa 2 Anfragen/s pro IP auf `/api/trpc/presentation.stats` mit Burst 10. Ein In-App-Limiter ist wegen des Caches nicht nötig.
- Indizes: `sessions_expires_at_idx` ist vorhanden. **[A]** Empfohlen ist zusätzlich ein Index auf `matches(company_id)`; der bestehende `matches_company_score_idx` deckt ihn bereits als Präfix ab.

## 7. Frontend-Anschluss (nach dem Merge, Owner Frontend)

In `src/shared/api/live/adapter.ts` wird der `NOT_SUPPORTED`-Handler durch einen Aufruf von `presentation.stats` über den bestehenden tRPC-Client ersetzt. Das Mapping ist 1:1, weil die Form identisch ist. Danach zeigt `/present` ohne `?demo=1` echte Daten. Es gibt keinen Fallback auf simulierte Daten.
