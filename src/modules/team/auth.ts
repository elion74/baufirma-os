/**
 * Team-Zugang für Beamer, Control Room und Pitch (unabhängig von der Teilnehmer-Session).
 *
 *  - Passwort: `TEAM_PASSWORD_HASH` im Format `scrypt$N$r$p$saltB64$hashB64` (Skript: scripts/team-password-hash.mjs)
 *  - Cookie `foresight_team` = `<ablauf_ms>.<hmac_base64url>`, HMAC-SHA256 mit `TEAM_COOKIE_SECRET` über
 *    Version, Ablaufzeit und einen Fingerabdruck des Passwort-Hashes (Passwortwechsel macht alte Cookies ungültig).
 *  - Fehlt eine der Variablen oder ist sie ungültig, ist der Team-Bereich gesperrt (fail closed).
 *
 * Keine Datenbank- und keine getServerEnv-Abhängigkeit: Die Datei wird auch im Next-Proxy (src/proxy.ts) genutzt.
 */
import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

export const TEAM_COOKIE_NAME = "foresight_team";
export const TEAM_SESSION_HOURS = 12;
const TEAM_SESSION_MS = TEAM_SESSION_HOURS * 60 * 60 * 1_000;
const COOKIE_VERSION = "v1";

export type ScryptParams = { N: number; r: number; p: number; salt: Buffer; hash: Buffer };

export type TeamConfig = { passwordHash: ScryptParams; cookieSecret: string; fingerprint: string };

export function parseScryptHash(value: string | undefined | null): ScryptParams | null {
  if (!value) return null;
  const parts = value.trim().split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [N, r, p] = parts.slice(1, 4).map((part) => Number(part));
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
  // N muss eine Zweierpotenz sein; Grenzen gegen Fehlkonfiguration und Speicherexplosion
  if (N! < 1_024 || N! > 2 ** 20 || (N! & (N! - 1)) !== 0 || r! < 1 || r! > 32 || p! < 1 || p! > 16) return null;
  const salt = Buffer.from(parts[4]!, "base64");
  const hash = Buffer.from(parts[5]!, "base64");
  if (salt.length < 8 || hash.length < 16 || hash.length > 128) return null;
  return { N: N!, r: r!, p: p!, salt, hash };
}

let cachedConfig: { key: string; config: TeamConfig | null } | undefined;

/** Liest die Team-Konfiguration aus der Umgebung; null = Team-Bereich gesperrt. */
export function getTeamConfig(env: NodeJS.ProcessEnv = process.env): TeamConfig | null {
  const rawHash = env.TEAM_PASSWORD_HASH ?? "";
  const secret = env.TEAM_COOKIE_SECRET ?? "";
  const key = `${rawHash}\u0000${secret}`;
  if (cachedConfig?.key === key) return cachedConfig.config;

  const passwordHash = parseScryptHash(rawHash);
  const config =
    passwordHash && secret.length >= 32
      ? {
          passwordHash,
          cookieSecret: secret,
          fingerprint: createHash("sha256").update(rawHash.trim()).digest("base64url").slice(0, 16),
        }
      : null;
  cachedConfig = { key, config };
  return config;
}

function scrypt(password: string, params: Omit<ScryptParams, "hash">, keyLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password.normalize("NFC"),
      params.salt,
      keyLength,
      { N: params.N, r: params.r, p: params.p, maxmem: 256 * params.N * params.r + 1024 * 1024 },
      (error, derived) => (error ? reject(error) : resolve(derived)),
    );
  });
}

export async function hashTeamPassword(
  password: string,
  options: { N?: number; r?: number; p?: number } = {},
): Promise<string> {
  const params = { N: options.N ?? 2 ** 15, r: options.r ?? 8, p: options.p ?? 1, salt: randomBytes(16) };
  const hash = await scrypt(password, params, 32);
  return `scrypt$${params.N}$${params.r}$${params.p}$${params.salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Zeitkonstanter Vergleich; liefert false bei fehlender Konfiguration. */
export async function verifyTeamPassword(password: string, config: TeamConfig | null): Promise<boolean> {
  if (!config || typeof password !== "string" || password.length === 0 || password.length > 512) return false;
  const derived = await scrypt(password, config.passwordHash, config.passwordHash.hash.length);
  return derived.length === config.passwordHash.hash.length && timingSafeEqual(derived, config.passwordHash.hash);
}

function signature(config: TeamConfig, expiresAt: number): Buffer {
  return createHmac("sha256", config.cookieSecret)
    .update(`${TEAM_COOKIE_NAME}.${COOKIE_VERSION}.${expiresAt}.${config.fingerprint}`)
    .digest();
}

export function createTeamCookieValue(config: TeamConfig, now = Date.now()): { value: string; expiresAt: Date } {
  const expiresAt = now + TEAM_SESSION_MS;
  return { value: `${expiresAt}.${signature(config, expiresAt).toString("base64url")}`, expiresAt: new Date(expiresAt) };
}

export function verifyTeamCookieValue(value: string | null | undefined, config: TeamConfig | null, now = Date.now()): boolean {
  if (!config || !value || value.length > 200) return false;
  const dot = value.indexOf(".");
  if (dot <= 0) return false;
  const expiresRaw = value.slice(0, dot);
  if (!/^\d{10,16}$/.test(expiresRaw)) return false;
  const expiresAt = Number(expiresRaw);
  // abgelaufen oder unplausibel weit in der Zukunft
  if (expiresAt <= now || expiresAt > now + TEAM_SESSION_MS + 60_000) return false;
  const given = Buffer.from(value.slice(dot + 1), "base64url");
  const expected = signature(config, expiresAt);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator !== -1 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return null;
}

/** Prüft das Team-Cookie eines Requests (tRPC-Kontext, Route-Handler). */
export function isTeamRequest(request: Request): boolean {
  return verifyTeamCookieValue(readCookieValue(request.headers.get("cookie"), TEAM_COOKIE_NAME), getTeamConfig());
}

function secureFlag(): string {
  return process.env.NODE_ENV === "production" ? "; Secure" : "";
}

export function teamCookieHeader(value: string, expiresAt: Date): string {
  return `${TEAM_COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Expires=${expiresAt.toUTCString()}${secureFlag()}`;
}

export function clearTeamCookieHeader(): string {
  return `${TEAM_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secureFlag()}`;
}

/**
 * Nur relative Pfade innerhalb der App als Weiterleitungsziel (kein Open Redirect).
 * Erlaubt: „/present?x=1“. Abgelehnt: „//evil.tld“, „/\\evil.tld“, „https://…“, Steuerzeichen.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/present"): string {
  if (!next || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  try {
    const url = new URL(next, "http://localhost");
    if (url.origin !== "http://localhost") return fallback;
    if (url.pathname.startsWith("/team/login") || url.pathname.startsWith("/api/")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** Erste Adresse aus X-Forwarded-For (die App läuft nur hinter Caddy auf localhost), sonst X-Real-IP. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unbekannt";
}
