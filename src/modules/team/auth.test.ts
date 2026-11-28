import { describe, expect, it } from "vitest";
import {
  clientIp,
  createTeamCookieValue,
  getTeamConfig,
  hashTeamPassword,
  parseScryptHash,
  safeNextPath,
  TEAM_SESSION_HOURS,
  verifyTeamCookieValue,
  verifyTeamPassword,
} from "./auth";

const SECRET = "x".repeat(40);

async function config(password = "richtig-langes-passwort") {
  // kleines N für schnelle Tests; Produktion nutzt 2^15
  const hash = await hashTeamPassword(password, { N: 1_024 });
  return { hash, config: getTeamConfig({ TEAM_PASSWORD_HASH: hash, TEAM_COOKIE_SECRET: SECRET } as unknown as NodeJS.ProcessEnv) };
}

describe("Team-Passwort (scrypt)", () => {
  it("akzeptiert das richtige und lehnt falsche Passwörter ab", async () => {
    const { config: team } = await config();
    expect(team).not.toBeNull();
    expect(await verifyTeamPassword("richtig-langes-passwort", team)).toBe(true);
    expect(await verifyTeamPassword("falsch", team)).toBe(false);
    expect(await verifyTeamPassword("", team)).toBe(false);
  });

  it("ist ohne Konfiguration gesperrt (fail closed)", async () => {
    expect(getTeamConfig({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    const { hash } = await config();
    expect(getTeamConfig({ TEAM_PASSWORD_HASH: hash, TEAM_COOKIE_SECRET: "zu-kurz" } as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(getTeamConfig({ TEAM_PASSWORD_HASH: "klartext", TEAM_COOKIE_SECRET: SECRET } as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(await verifyTeamPassword("irgendwas", null)).toBe(false);
  });

  it("parst nur gültige scrypt-Hashes", () => {
    expect(parseScryptHash("scrypt$16384$8$1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaGhhc2g=")).not.toBeNull();
    expect(parseScryptHash("scrypt$1000$8$1$c2FsdHNhbHQ=$aGFzaA==")).toBeNull(); // N keine Zweierpotenz
    expect(parseScryptHash("bcrypt$x")).toBeNull();
    expect(parseScryptHash(undefined)).toBeNull();
  });
});

describe("Team-Cookie (HMAC)", () => {
  it("ist 12 Stunden gültig und danach abgelaufen", async () => {
    const { config: team } = await config();
    const now = Date.UTC(2026, 10, 28, 12);
    const cookie = createTeamCookieValue(team!, now);
    expect(cookie.expiresAt.getTime() - now).toBe(TEAM_SESSION_HOURS * 3_600_000);
    expect(verifyTeamCookieValue(cookie.value, team, now + 1_000)).toBe(true);
    expect(verifyTeamCookieValue(cookie.value, team, now + TEAM_SESSION_HOURS * 3_600_000 + 1)).toBe(false);
  });

  it("lehnt manipulierte, fremde und leere Cookies ab", async () => {
    const { config: team } = await config();
    const now = Date.now();
    const { value } = createTeamCookieValue(team!, now);
    const [expires, signature] = value.split(".");
    expect(verifyTeamCookieValue(`${Number(expires) + 60_000}.${signature}`, team, now)).toBe(false);
    expect(verifyTeamCookieValue(`${expires}.${signature!.slice(0, -2)}AA`, team, now)).toBe(false);
    expect(verifyTeamCookieValue("", team, now)).toBe(false);
    expect(verifyTeamCookieValue("abc", team, now)).toBe(false);
    expect(verifyTeamCookieValue(value, null, now)).toBe(false);

    const other = getTeamConfig({ TEAM_PASSWORD_HASH: (await config()).hash, TEAM_COOKIE_SECRET: SECRET } as unknown as NodeJS.ProcessEnv);
    // anderer Passwort-Hash (Passwortwechsel) → alte Cookies ungültig
    expect(verifyTeamCookieValue(value, other, now)).toBe(false);
  });
});

describe("safeNextPath (kein Open Redirect)", () => {
  it.each([
    ["/present", "/present"],
    ["/present/control?x=1", "/present/control?x=1"],
    ["/pitch#2", "/pitch#2"],
  ])("erlaubt %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each(["https://evil.tld", "//evil.tld", "/\\evil.tld", "javascript:alert(1)", "present", "/team/login", "/api/x", "/a\nb"])(
    "lehnt %s ab",
    (input) => {
      expect(safeNextPath(input)).toBe("/present");
    },
  );
});

describe("clientIp", () => {
  it("nimmt die erste Adresse aus X-Forwarded-For", () => {
    const request = new Request("http://localhost/", { headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" } });
    expect(clientIp(request)).toBe("203.0.113.7");
  });
});
