import { describe, expect, it } from "vitest";
import {
  distanceKm,
  geocodeGermanLocation,
  pointOfNuts,
  pointOfPlace,
  pointOfPostalCode,
  primaryNuts,
  roundPoint,
} from "./index";

describe("Offline-Geokodierung", () => {
  it("findet Postleitzahlen (Berlin-Mitte, München, Kiel)", () => {
    const berlin = pointOfPostalCode("10115")!;
    expect(berlin.lat).toBeCloseTo(52.53, 1);
    expect(berlin.lng).toBeCloseTo(13.38, 1);
    expect(distanceKm(pointOfPostalCode("80331")!, { lat: 48.137, lng: 11.575 })).toBeLessThan(5);
    expect(distanceKm(pointOfPostalCode("24103")!, { lat: 54.323, lng: 10.123 })).toBeLessThan(5);
  });

  it("liefert null für unbekannte oder ungültige Postleitzahlen", () => {
    expect(pointOfPostalCode("00000")).toBeNull();
    expect(pointOfPostalCode("1234")).toBeNull();
    expect(pointOfPostalCode(null)).toBeNull();
  });

  it("findet eindeutige Orte, auch mit Umlauten und Zusätzen", () => {
    expect(distanceKm(pointOfPlace("Köln")!, { lat: 50.94, lng: 6.96 })).toBeLessThan(15);
    expect(distanceKm(pointOfPlace("Hamburg")!, { lat: 53.55, lng: 10.0 })).toBeLessThan(15);
    expect(distanceKm(pointOfPlace("Frankfurt am Main")!, { lat: 50.11, lng: 8.68 })).toBeLessThan(15);
    expect(distanceKm(pointOfPlace("Görlitz")!, { lat: 51.15, lng: 14.99 })).toBeLessThan(15);
  });

  it("erfindet keinen Ort für mehrdeutige oder unbekannte Namen", () => {
    expect(pointOfPlace("Neuenkirchen")).toBeNull();
    expect(pointOfPlace("Lichtenau")).toBeNull();
    expect(pointOfPlace("Atlantis")).toBeNull();
    expect(geocodeGermanLocation({ postalCode: null, city: "Fantasiestadt" })).toBeNull();
  });

  it("bevorzugt die PLZ, auch wenn sie im Ortsfeld steht", () => {
    expect(geocodeGermanLocation({ postalCode: "01067", city: "Hamburg" })?.source).toBe("postal_code");
    const fromCity = geocodeGermanLocation({ city: "01067 Dresden" })!;
    expect(fromCity.source).toBe("postal_code");
    expect(distanceKm(fromCity, { lat: 51.05, lng: 13.74 })).toBeLessThan(5);
  });

  it("nutzt NUTS-Mittelpunkte für Ausschreibungen", () => {
    expect(pointOfNuts("DE300")).toEqual({ lat: 52.5005, lng: 13.4022 });
    expect(pointOfNuts("XX1")).toBeNull();
    expect(primaryNuts(["DE3", "DE300", "FRX"])).toBe("DE300");
  });

  it("rundet auf 0,1°", () => {
    expect(roundPoint({ lat: 52.5349, lng: 13.3862 })).toEqual({ lat: 52.5, lng: 13.4 });
  });
});
