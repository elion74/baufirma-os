import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lte, sql } from "drizzle-orm";
import { getServerEnv } from "@/shared/config/env";
import { getDatabase } from "@/shared/db/client";
import { sessions, users, type Session } from "@/shared/db/schema";

const CAPACITY_LOCK_ID = 1_941_174;

export class SessionCapacityError extends Error {
  constructor() {
    super("Das Teilnehmerlimit ist erreicht.");
    this.name = "SessionCapacityError";
  }
}

export type CreatedSession = {
  token: string;
  session: Session;
};

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function cleanupExpiredSessions(now = new Date()): Promise<number> {
  const deleted = await getDatabase()
    .delete(sessions)
    .where(lte(sessions.expiresAt, now))
    .returning({ id: sessions.id });

  return deleted.length;
}

export async function findActiveSession(
  token: string,
  now = new Date(),
): Promise<Session | null> {
  const tokenHash = hashSessionToken(token);
  const [session] = await getDatabase()
    .select()
    .from(sessions)
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  if (!session) {
    return null;
  }

  await getDatabase()
    .update(sessions)
    .set({ lastSeenAt: now, updatedAt: now })
    .where(eq(sessions.id, session.id));

  return { ...session, lastSeenAt: now, updatedAt: now };
}

export async function createSession(now = new Date()): Promise<CreatedSession> {
  const env = getServerEnv();
  const expiresAt = new Date(now.getTime() + env.SESSION_TTL_HOURS * 60 * 60 * 1_000);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);

  const session = await getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(${CAPACITY_LOCK_ID})`);
    await transaction.delete(sessions).where(lte(sessions.expiresAt, now));

    const [active] = await transaction
      .select({ value: count() })
      .from(sessions)
      .where(gt(sessions.expiresAt, now));

    if ((active?.value ?? 0) >= env.MAX_ACTIVE_SESSIONS) {
      throw new SessionCapacityError();
    }

    const [user] = await transaction.insert(users).values({}).returning();
    if (!user) {
      throw new Error("Anonymer Benutzer konnte nicht erstellt werden.");
    }

    const [created] = await transaction
      .insert(sessions)
      .values({ userId: user.id, tokenHash, expiresAt, lastSeenAt: now })
      .returning();

    if (!created) {
      throw new Error("Session konnte nicht erstellt werden.");
    }

    return created;
  });

  return { token, session };
}

export async function deleteSession(token: string): Promise<void> {
  await getDatabase()
    .delete(sessions)
    .where(eq(sessions.tokenHash, hashSessionToken(token)));
}
