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
import type { SessionStatus } from "@/shared/contracts";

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

export async function POST(request: Request) {
  const existingToken = readSessionToken(request);
  if (existingToken) {
    const existingSession = await findActiveSession(existingToken);
    if (existingSession) {
      return NextResponse.json<SessionStatus>(
        sessionResponse(existingSession.userId, existingSession.expiresAt),
      );
    }
  }

  try {
    const { token, session } = await createSession();
    const response = NextResponse.json<SessionStatus>(
      sessionResponse(session.userId, session.expiresAt),
      { status: 201 },
    );
    response.headers.append("set-cookie", createSessionCookie(token, session.expiresAt));
    return response;
  } catch (error) {
    if (error instanceof SessionCapacityError) {
      return NextResponse.json(
        { error: error.message, code: "SESSION_CAPACITY_REACHED" },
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
