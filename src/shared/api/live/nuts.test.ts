import { describe, expect, it } from "vitest";
// Relative Importe: "@"-Alias in vitest.config.ts ist unter Windows defekt (REQUEST R14).
import { approxFromNuts, toTenderView } from "./mapping";
import { NUTS_DE } from "./nuts-de";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  publicationNumber: "1-2026",
  title: "T",
  description: null,
  buyerName: null,
  cpvCodes: [],
  nutsCodes: [] as string[],
  countryCode: "DE",
  latitude: null as number | null,
  longitude: null as number | null,
  deadline: null,
  publishedAt: null,
  sourceUrl: "https://ted.europa.eu/x",
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

describe("NUTS lookup", () => {
  it("covers all ~400 German NUTS-3 regions", () => {
    expect(Object.keys(NUTS_DE).filter((k) => k.length === 5).length).toBe(401);
  });

  it("resolves NUTS-3 and labels it as approximation", () => {
    const r = approxFromNuts(["DE232", "DEU"]);
    expect(r?.code).toBe("DE232");
    expect(r?.label).toBe("≈ Region DE232 (Regensburg, Kreisfreie Stadt)");
    expect(r?.point.lat).toBeCloseTo(49.0, 0);
    expect(r?.point.lng).toBeCloseTo(12.1, 0);
  });

  it("falls back to NUTS-2/1 and ignores non-NUTS codes", () => {
    expect(approxFromNuts(["DE21Z"])?.code).toBe("DE21"); // unbekannt auf Ebene 3 → Oberbayern
    expect(approxFromNuts(["DEU"])).toBeNull(); // ISO-Ländercode, kein NUTS
    expect(approxFromNuts(["FR101"])).toBeNull();
    expect(approxFromNuts([])).toBeNull();
  });

  it("prefers finest level across multiple codes", () => {
    expect(approxFromNuts(["DE2", "DE212"])?.code).toBe("DE212");
  });

  it("tender mapping uses approximation only without backend coordinates", () => {
    const approx = toTenderView({ ...base, nutsCodes: ["DE300", "DEU"] });
    expect(approx.locationLabel).toMatch(/^≈ Region DE300 \(Berlin\)/);
    expect(approx.point).not.toBeNull();
    const exact = toTenderView({ ...base, nutsCodes: ["DE300"], latitude: 50, longitude: 8 });
    expect(exact.point).toEqual({ lat: 50, lng: 8 });
    expect(exact.locationLabel).toBe("DE300");
    expect(toTenderView({ ...base, nutsCodes: ["XX"] }).point).toBeNull();
  });
});
