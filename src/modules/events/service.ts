/**
 * Präsentationssessions („Events“): höchstens eine offene, Teilnehmer per Join-Token, Präsentationszustand.
 */
import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { PresentationEvent, PresentationState } from "@/shared/contracts";
import { getServerEnv } from "@/shared/config/env";
import { getDatabase } from "@/shared/db/client";
import {
  eventActivity,
  eventParticipants,
  presentationEvents,
  presentationState,
  type PresentationEventRecord,
} from "@/shared/db/schema";

const EVENT_LOCK_ID = 1_941_175;
const STATE_ROW_ID = 1;

/** Join-Token: 128 bit Zufall, base64url (22 Zeichen) */
export function createJoinToken(): string {
  return randomBytes(16).toString("base64url");
}

/** Formale Prüfung vor jeder DB-Abfrage */
export function isPlausibleJoinToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(token);
}

export function joinUrlFor(token: string): string {
  return `${getServerEnv().PUBLIC_BASE_URL}/join?event=${encodeURIComponent(token)}`;
}

export function toEventContract(event: PresentationEventRecord): PresentationEvent {
  return {
    id: event.id,
    title: event.title,
    status: event.status === "open" || event.status === "closed" ? event.status : "archived",
    joinToken: event.joinToken,
    joinUrl: joinUrlFor(event.joinToken),
    createdAt: event.createdAt.toISOString(),
    closedAt: event.closedAt?.toISOString() ?? null,
  };
}

export function anonLabel(anonNumber: number): string {
  return `Teilnehmer ${anonNumber}`;
}

/** Aktuelle Session: die (einzige) nicht archivierte – offen oder bereits geschlossen. */
export async function findCurrentEvent(): Promise<PresentationEventRecord | null> {
  const [event] = await getDatabase()
    .select()
    .from(presentationEvents)
    .where(ne(presentationEvents.status, "archived"))
    .orderBy(desc(presentationEvents.createdAt))
    .limit(1);
  return event ?? null;
}

export async function listEvents(limit = 50): Promise<PresentationEventRecord[]> {
  return getDatabase().select().from(presentationEvents).orderBy(desc(presentationEvents.createdAt)).limit(limit);
}

/** Öffentlich: nimmt dieser Token gerade Teilnehmer an? Unbekannte Tokens verraten nichts. */
export async function resolveEvent(token: string): Promise<{ accepting: boolean; title: string | null }> {
  if (!isPlausibleJoinToken(token)) return { accepting: false, title: null };
  const [event] = await getDatabase()
    .select({ status: presentationEvents.status, title: presentationEvents.title })
    .from(presentationEvents)
    .where(eq(presentationEvents.joinToken, token))
    .limit(1);
  if (!event) return { accepting: false, title: null };
  return { accepting: event.status === "open", title: event.title };
}

export type JoinResult = { joined: false } | { joined: true; participantId: string; anonNumber: number; created: boolean };

/**
 * Ordnet einen Benutzer der offenen Session mit diesem Token zu. Idempotent (eindeutig je Event und Benutzer).
 * Geschlossene, archivierte oder unbekannte Tokens → `{ joined: false }` (still ignoriert).
 * Die Zeilensperre auf dem Event serialisiert parallele Beitritte, damit die Nummern lückenlos und eindeutig bleiben.
 */
export async function joinEvent(userId: string, token: unknown): Promise<JoinResult> {
  if (!isPlausibleJoinToken(token)) return { joined: false };

  return getDatabase().transaction(async (tx) => {
    const [event] = await tx
      .select({ id: presentationEvents.id })
      .from(presentationEvents)
      .where(and(eq(presentationEvents.joinToken, token), eq(presentationEvents.status, "open")))
      .for("update")
      .limit(1);
    if (!event) return { joined: false } as const;

    const [existing] = await tx
      .select({ id: eventParticipants.id, anonNumber: eventParticipants.anonNumber })
      .from(eventParticipants)
      .where(and(eq(eventParticipants.eventId, event.id), eq(eventParticipants.userId, userId)))
      .limit(1);
    if (existing) return { joined: true, participantId: existing.id, anonNumber: existing.anonNumber, created: false } as const;

    const [next] = await tx
      .select({ value: sql<number>`coalesce(max(${eventParticipants.anonNumber}), 0) + 1` })
      .from(eventParticipants)
      .where(eq(eventParticipants.eventId, event.id));
    const anonNumber = Number(next?.value ?? 1);

    const [created] = await tx
      .insert(eventParticipants)
      .values({ eventId: event.id, userId, anonNumber })
      .onConflictDoNothing()
      .returning({ id: eventParticipants.id });
    if (!created) return { joined: false } as const;

    await tx.insert(eventActivity).values({ eventId: event.id, participantId: created.id, kind: "joined" });
    return { joined: true, participantId: created.id, anonNumber, created: true } as const;
  });
}

/** Schließt und archiviert alle bisherigen Sessions und legt eine neue, leere offene an. */
export async function prepareEvent(title: string): Promise<PresentationEventRecord> {
  return getDatabase().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${EVENT_LOCK_ID})`);
    const now = new Date();
    await tx
      .update(presentationEvents)
      .set({ status: "archived", closedAt: sql`coalesce(${presentationEvents.closedAt}, now())` })
      .where(inArray(presentationEvents.status, ["open", "closed"]));

    const [event] = await tx
      .insert(presentationEvents)
      .values({ title, status: "open", joinToken: createJoinToken() })
      .returning();
    if (!event) throw new Error("Präsentationssession konnte nicht angelegt werden.");

    await bumpState(tx, {}, now);
    return event;
  });
}

/** Aktuelle offene Session nimmt keine Teilnehmer mehr an. */
export async function closeEvent(): Promise<PresentationEventRecord | null> {
  const [event] = await getDatabase()
    .update(presentationEvents)
    .set({ status: "closed", closedAt: new Date() })
    .where(eq(presentationEvents.status, "open"))
    .returning();
  return event ?? (await findCurrentEvent());
}

/* ───────── Präsentationszustand ───────── */

type Tx = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];
type StatePatch = Partial<Pick<PresentationState, "mode" | "slide" | "demo">>;

async function bumpState(tx: Tx | ReturnType<typeof getDatabase>, patch: StatePatch, now = new Date()) {
  const [row] = await tx
    .insert(presentationState)
    .values({ id: STATE_ROW_ID, ...patch, version: 1, updatedAt: now })
    .onConflictDoUpdate({
      target: presentationState.id,
      set: { ...patch, version: sql`${presentationState.version} + 1`, updatedAt: now },
    })
    .returning();
  return row!;
}

export async function getPresentationState(): Promise<PresentationState> {
  const [row] = await getDatabase().select().from(presentationState).where(eq(presentationState.id, STATE_ROW_ID)).limit(1);
  const event = await findCurrentEvent();
  return toStateContract(row ?? null, event?.id ?? null);
}

export async function setPresentationState(patch: StatePatch): Promise<PresentationState> {
  const row = await bumpState(getDatabase(), patch);
  const event = await findCurrentEvent();
  return toStateContract(row, event?.id ?? null);
}

function toStateContract(
  row: typeof presentationState.$inferSelect | null,
  eventId: string | null,
): PresentationState {
  const mode = row?.mode;
  return {
    eventId,
    mode: mode === "invite" || mode === "map" || mode === "closing" ? mode : "pitch",
    slide: row?.slide ?? 0,
    demo: row?.demo ?? false,
    version: row?.version ?? 0,
    updatedAt: (row?.updatedAt ?? new Date(0)).toISOString(),
  };
}
