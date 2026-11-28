import { describe, expect, it } from "vitest";
import type { Company, CompanyPipeline } from "@/shared/db/schema";
import { deriveParticipantStatus, toPipelineStatus } from "./pipeline";

const company = { id: "c", aiProfile: null, updatedAt: new Date("2026-11-28T10:00:00Z") } as Company;

function row(partial: Partial<CompanyPipeline>): CompanyPipeline {
  return {
    companyId: "c",
    profileStatus: "idle",
    profileError: null,
    profileUpdatedAt: null,
    matchingStatus: "idle",
    matchingError: null,
    matchingUpdatedAt: null,
    evaluated: 0,
    matchCount: 0,
    updatedAt: new Date("2026-11-28T10:05:00Z"),
    ...partial,
  };
}

describe("deriveParticipantStatus", () => {
  it.each([
    [{ hasCompany: false, hasAiProfile: false, profile: "idle", matching: "idle" }, "joined"],
    [{ hasCompany: true, hasAiProfile: false, profile: "idle", matching: "idle" }, "profiling"],
    [{ hasCompany: true, hasAiProfile: false, profile: "running", matching: "idle" }, "profiling"],
    [{ hasCompany: true, hasAiProfile: true, profile: "done", matching: "idle" }, "analyzing"],
    [{ hasCompany: true, hasAiProfile: true, profile: "done", matching: "queued" }, "analyzing"],
    [{ hasCompany: true, hasAiProfile: true, profile: "done", matching: "running" }, "matching"],
    [{ hasCompany: true, hasAiProfile: true, profile: "done", matching: "done" }, "done"],
    [{ hasCompany: true, hasAiProfile: false, profile: "error", matching: "idle" }, "error"],
    [{ hasCompany: true, hasAiProfile: false, profile: "error", matching: "done" }, "done"],
    [{ hasCompany: true, hasAiProfile: true, profile: "done", matching: "error" }, "error"],
  ] as const)("%o → %s", (input, expected) => {
    expect(deriveParticipantStatus(input)).toBe(expected);
  });
});

describe("toPipelineStatus", () => {
  it("liefert idle ohne Unternehmen", () => {
    expect(toPipelineStatus(null, null)).toMatchObject({ status: "joined", profile: "idle", matching: "idle", error: null });
  });

  it("zeigt Matching-Fehler vor Profilfehler und übernimmt Kennzahlen", () => {
    const status = toPipelineStatus(
      company,
      row({ profileStatus: "error", profileError: "Profil kaputt", matchingStatus: "error", matchingError: "Zeitüberschreitung" }),
    );
    expect(status).toMatchObject({ status: "error", error: "Zeitüberschreitung" });
    const done = toPipelineStatus(company, row({ profileStatus: "done", matchingStatus: "done", evaluated: 10, matchCount: 3 }));
    expect(done).toMatchObject({ status: "done", evaluated: 10, matchCount: 3, error: null, updatedAt: "2026-11-28T10:05:00.000Z" });
  });

  it("wertet ein vorhandenes KI-Profil ohne Pipeline-Zeile als fertig", () => {
    expect(toPipelineStatus({ ...company, aiProfile: { summary: "x" } }, null)).toMatchObject({ profile: "done", status: "analyzing" });
  });
});
