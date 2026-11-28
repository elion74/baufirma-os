import { describe, expect, it } from "vitest";
import { classifyGeminiError, GeminiError } from "./gemini";

describe("classifyGeminiError", () => {
  it.each([
    [{ status: 429 }, "rate_limited", true],
    [{ status: 503 }, "unavailable", true],
    [{ status: 504 }, "timeout", true],
    [{ status: 400 }, "rejected", false],
    [Object.assign(new Error("abgebrochen"), { name: "AbortError" }), "timeout", true],
    [new SyntaxError("Unexpected token"), "invalid_response", false],
    [new TypeError("fetch failed"), "unavailable", true],
  ] as const)("%o → %s", (error, kind, transient) => {
    const classified = classifyGeminiError(error);
    expect(classified).toBeInstanceOf(GeminiError);
    expect(classified.kind).toBe(kind);
    expect(classified.transient).toBe(transient);
    // deutsche, verständliche Meldung ohne technische Details
    expect(classified.message).toMatch(/Gemini|KI/);
  });

  it("Kontingent erschöpft wird nicht wiederholt und als 429 gemeldet", () => {
    const quota = new GeminiError("quota", "Das KI-Kontingent ist ausgeschöpft.");
    expect(quota.transient).toBe(false);
    expect(quota.code).toBe("TOO_MANY_REQUESTS");
  });
});
