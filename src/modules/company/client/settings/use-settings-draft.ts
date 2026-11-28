"use client";

import { useCallback, useMemo, useState } from "react";
import type { CompanyProfile, CompanyUpdate } from "@/shared/view-models";
import { clampRadius } from "../presets";
import { normalizeWebsite } from "../use-onboarding";

export type SettingsDraft = {
  name: string;
  website: string;
  location: string;
  services: string[];
  specializations: string[];
  radius: number;
};
export type SettingsField = keyof SettingsDraft;
export type SettingsErrors = Partial<Record<SettingsField, string>>;

/** Felder, deren Änderung eine neue Profil-Analyse nach sich zieht */
export const ANALYSIS_FIELDS: readonly SettingsField[] = ["name", "website", "location", "services"];
/** Felder, die die Bewertung der Ausschreibungen beeinflussen */
export const MATCHING_FIELDS: readonly SettingsField[] = ["name", "website", "location", "services", "specializations", "radius"];

const displayWebsite = (w: string | null) => (w ?? "").replace(/^https?:\/\//i, "").replace(/\/$/, "");

export function fromProfile(p: CompanyProfile): SettingsDraft {
  return {
    name: p.name,
    website: displayWebsite(p.website),
    location: p.location.label,
    services: p.services,
    specializations: p.specializations,
    radius: clampRadius(p.searchRadiusKm),
  };
}

const same = (a: SettingsDraft[SettingsField], b: SettingsDraft[SettingsField]) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((v, i) => v === b[i])
    : typeof a === "string" && typeof b === "string"
      ? a.trim() === b.trim()
      : a === b;

export function validate(d: SettingsDraft): SettingsErrors {
  const e: SettingsErrors = {};
  if (d.name.trim().length < 2) e.name = "Bitte geben Sie den Firmennamen an.";
  if (d.location.trim().length < 2) e.location = "Bitte geben Sie den Ort an, z. B. Regensburg.";
  if (d.services.length < 1) e.services = "Mindestens eine Leistung wird für die Suche benötigt.";
  const w = normalizeWebsite(d.website);
  if (w) {
    try {
      const u = new URL(w);
      if (!u.hostname.includes(".")) throw new Error("host");
    } catch {
      e.website = "Bitte prüfen Sie die Adresse, z. B. muster-bau.de.";
    }
  }
  return e;
}

/**
 * Entwurf als Überlagerung: nur angefasste Felder liegen lokal, alles andere kommt
 * live aus dem Profil (z. B. Spezialisierungen, die während der Analyse eintreffen).
 */
export function useSettingsDraft(profile: CompanyProfile | null) {
  const [edits, setEdits] = useState<Partial<SettingsDraft>>({});
  const [errors, setErrors] = useState<SettingsErrors>({});

  const base = useMemo(() => (profile ? fromProfile(profile) : null), [profile]);
  const draft = useMemo<SettingsDraft | null>(() => (base ? { ...base, ...edits } : null), [base, edits]);

  const changed = useMemo(() => {
    if (!base || !draft) return [] as SettingsField[];
    return (Object.keys(edits) as SettingsField[]).filter((k) => !same(draft[k], base[k]));
  }, [base, draft, edits]);

  const patch = useCallback((p: Partial<SettingsDraft>) => {
    setEdits((e) => ({ ...e, ...p }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(p)) delete next[k as SettingsField];
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setEdits({});
    setErrors({});
  }, []);

  /** Nur Geändertes schicken – Name/Website/Ort/Leistungen stoßen im Backend eine neue Analyse an. */
  const toUpdate = useCallback((): CompanyUpdate | null => {
    if (!draft) return null;
    const u: CompanyUpdate = {};
    for (const k of changed) {
      if (k === "name") u.name = draft.name.trim();
      else if (k === "website") u.website = normalizeWebsite(draft.website);
      else if (k === "location") u.location = draft.location.trim();
      else if (k === "services") u.services = draft.services;
      else if (k === "specializations") u.specializations = draft.specializations;
      else if (k === "radius") u.searchRadiusKm = draft.radius;
    }
    return u;
  }, [changed, draft]);

  return { draft, base, changed, dirty: changed.length > 0, errors, setErrors, patch, reset, toUpdate };
}
