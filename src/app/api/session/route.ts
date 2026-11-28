import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  createSessionCookie,
  readSessionToken,
} from "@/modules/auth/cookies";
import {
  createSession,
  deleteSession,
  findActiveSession,
  SessionCapacityError,
} from "@/modules/auth/session-service";
import { getServerEnv } from "@/shared/config/env";
import type { SessionStatus } from "@/shared/contracts";
import { findCurrentEvent, joinEvent } from "@/modules/events/service";

export const runtime = "nodejs";

function sessionResponse(userId: string, expiresAt: Date): SessionStatus {
  return {
    authenticated: true,
    userId,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const token = readSessionToken(request);
  if (!token) {
    return NextResponse.json<SessionStatus>({ authenticated: false });
  }

  const session = await findActiveSession(token);
  if (!session) {
    const response = NextResponse.json<SessionStatus>({ authenticated: false });
    response.headers.append("set-cookie", clearSessionCookie());
    return response;
  }

  return NextResponse.json<SessionStatus>(
    sessionResponse(session.userId, session.expiresAt),
  );
}

/** Optionaler Body `{ event: "<join-token>" }`; alles andere (leer, kein JSON) wird ignoriert. */
async function readEventToken(request: Request): Promise<string | null> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return null;
  try {
    const body = (await request.json()) as { event?: unknown } | null;
    return typeof body?.event === "string" ? body.event : null;
  } catch {
    return null;
  }
}

async function findOpenEventToken(): Promise<string | null> {
  const current = await findCurrentEvent();
  return current?.status === "open" ? current.joinToken : null;
}

/**
 * Ordnet die Session der offenen Präsentation zu (idempotent). Geschlossene oder unbekannte Tokens werden still
 * ignoriert – die App bleibt nutzbar, der Teilnehmer erscheint nur in keiner Präsentation.
 */
async function attachToEvent(userId: string, eventToken: string | null): Promise<void> {
  try {
    // Ohne Token (statischer QR-Code, /join direkt): der aktuell offenen Präsentation zuordnen, falls es eine gibt
    const token = eventToken ?? (await findOpenEventToken());
    if (!token) return;
    await joinEvent(userId, token);
  } catch {
    console.warn("[session] Zuordnung zur Präsentation fehlgeschlagen");
  }
}

export async function POST(request: Request) {
  const eventToken = await readEventToken(request);
  const existingToken = readSessionToken(request);
  if (existingToken) {
    const existingSession = await findActiveSession(existingToken);
    if (existingSession) {
      await attachToEvent(existingSession.userId, eventToken);
      return NextResponse.json<SessionStatus>(
        sessionResponse(existingSession.userId, existingSession.expiresAt),
      );
    }
  }

  try {
    const { token, session } = await createSession();
    await attachToEvent(session.userId, eventToken);
    const response = NextResponse.json<SessionStatus>(
      sessionResponse(session.userId, session.expiresAt),
      { status: 201 },
    );
    response.headers.append("set-cookie", createSessionCookie(token, session.expiresAt));
    return response;
  } catch (error) {
    if (error instanceof SessionCapacityError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "SESSION_CAPACITY_REACHED",
          maxActiveSessions: getServerEnv().MAX_ACTIVE_SESSIONS,
        },
        { status: 429 },
      );
    }

    throw error;
  }
}

export async function DELETE(request: Request) {
  const token = readSessionToken(request);
  if (token) {
    await deleteSession(token);
  }

  const response = new NextResponse(null, { status: 204 });
  response.headers.append("set-cookie", clearSessionCookie());
  return response;
}
