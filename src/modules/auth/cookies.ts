import { getServerEnv } from "@/shared/config/env";

export function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }

    const key = part.slice(0, separator).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }

  return null;
}

export function readSessionToken(request: Request): string | null {
  const env = getServerEnv();
  return readCookie(request.headers.get("cookie"), env.SESSION_COOKIE_NAME);
}

export function createSessionCookie(token: string, expiresAt: Date): string {
  const env = getServerEnv();
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";

  return `${env.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`;
}

export function clearSessionCookie(): string {
  const env = getServerEnv();
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";

  return `${env.SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
