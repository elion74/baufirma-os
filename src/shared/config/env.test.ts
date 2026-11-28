import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerEnv, resetServerEnvForTests } from "./env";

describe("getServerEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetServerEnvForTests();
  });

  it("treats an empty optional Gemini key as not configured", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost:5432/database");
    vi.stubEnv("GEMINI_API_KEY", "");
    resetServerEnvForTests();

    expect(getServerEnv().GEMINI_API_KEY).toBeUndefined();
  });
});
