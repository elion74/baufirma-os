import { NextResponse } from "next/server";
import { RateLimiter } from "@/shared/api/rate-limit";
import {
  clientIp,
  createTeamCookieValue,
  getTeamConfig,
  safeNextPath,
  teamCookieHeader,
  verifyTeamPassword,
} from "@/modules/team/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 10 Versuche je IP in 15 Minuten (im Speicher, eine App-Instanz) */
const loginLimiter = new RateLimiter(10, 15 * 60_000);

type LoginBody = { password: string; next: string | null; form: boolean };

async function readBody(request: Request): Promise<LoginBody | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body = (await request.json()) as { password?: unknown; next?: unknown };
      return {
        password: typeof body.password === "string" ? body.password : "",
        next: typeof body.next === "string" ? body.next : null,
        form: false,
      };
    }
    if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
      const form = await request.formData();
      const password = form.get("password");
      const next = form.get("next");
      return {
        password: typeof password === "string" ? password : "",
        next: typeof next === "string" ? next : null,
        form: true,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/** Relative Weiterleitung (unabhängig vom Host-Header hinter dem Reverse Proxy) */
function seeOther(location: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { location } });
}

function noStore(response: NextResponse): NextResponse {
  response.headers.set("cache-control", "no-store");
  response.headers.set("x-robots-tag", "noindex, nofollow");
  return response;
}

function failure(body: LoginBody | null, status: number, code: string, error: string) {
  if (body?.form) {
    const params = new URLSearchParams({ error: code });
    if (body.next) params.set("next", safeNextPath(body.next));
    return noStore(seeOther(`/team/login?${params.toString()}`));
  }
  return noStore(NextResponse.json({ error, code }, { status }));
}

export async function POST(request: Request) {
  const body = await readBody(request);
  const config = getTeamConfig();
  if (!config) {
    return failure(body, 503, "disabled", "Der Team-Bereich ist nicht konfiguriert und daher gesperrt.");
  }

  const waitMs = loginLimiter.take(clientIp(request));
  if (waitMs > 0) {
    const minutes = Math.max(1, Math.ceil(waitMs / 60_000));
    const response = failure(
      body,
      429,
      "rate_limited",
      `Zu viele Anmeldeversuche. Bitte in ${minutes === 1 ? "einer Minute" : `${minutes} Minuten`} erneut versuchen.`,
    );
    response.headers.set("retry-after", String(Math.ceil(waitMs / 1_000)));
    return response;
  }

  if (!body) {
    return failure(body, 400, "bad_request", "Ungültige Anfrage.");
  }

  if (!(await verifyTeamPassword(body.password, config))) {
    return failure(body, 401, "invalid", "Das Passwort ist nicht korrekt.");
  }

  const cookie = createTeamCookieValue(config);
  const next = safeNextPath(body.next);
  const response = body.form
    ? seeOther(next)
    : NextResponse.json({ ok: true, next, expiresAt: cookie.expiresAt.toISOString() });
  response.headers.append("set-cookie", teamCookieHeader(cookie.value, cookie.expiresAt));
  return noStore(response);
}
