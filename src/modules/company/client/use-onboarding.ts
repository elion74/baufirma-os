"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { apiKey, useApiMutation, useApiQuery } from "@/shared/api/hooks";
import { CompanyInput, type CompanyProfile } from "@/shared/view-models";
import { RADIUS_DEFAULT, type CompanyPreset } from "./presets";

/* ───────────────────────── Eigene Eingabe ───────────────────────── */

export type CompanyDraft = {
  name: string;
  location: string;
  website: string;
  services: string[];
};

export type DraftField = keyof CompanyDraft;
export type DraftErrors = Partial<Record<DraftField, string>>;

const MESSAGES: Record<DraftField, string> = {
  name: "Bitte geben Sie den Firmennamen an.",
  location: "Bitte geben Sie den Ort an, z. B. Regensburg.",
  website: "Bitte prüfen Sie die Adresse, z. B. muster-bau.de.",
  services: "Wählen Sie mindestens einen Tätigkeitsbereich.",
};

export const emptyDraft = (): CompanyDraft => ({ name: "", location: "", website: "", services: [] });

export function normalizeWebsite(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export function draftToInput(d: CompanyDraft): CompanyInput {
  return {
    name: d.name.trim(),
    website: normalizeWebsite(d.website),
    location: d.location.trim(),
    services: d.services,
    searchRadiusKm: RADIUS_DEFAULT,
  };
}

export function presetToInput(p: CompanyPreset): CompanyInput {
  return {
    name: p.name,
    website: p.website,
    location: p.location,
    services: [...p.services],
    searchRadiusKm: p.searchRadiusKm,
    point: { ...p.point },
  };
}

/** Validiert gegen den Vertrag (`CompanyInput`) und übersetzt Fehler ins Deutsche. */
export function validateDraft(d: CompanyDraft): DraftErrors {
  const res = CompanyInput.safeParse(draftToInput(d));
  const errors: DraftErrors = {};
  if (!res.success) {
    for (const issue of res.error.issues) {
      const f = issue.path[0] as DraftField | undefined;
      if (!f || !(f in MESSAGES) || errors[f]) continue;
      errors[f] = MESSAGES[f];
    }
  }
  return errors;
}

export function useCompanyDraft() {
  const [draft, setDraft] = useState<CompanyDraft>(emptyDraft);
  const [errors, setErrors] = useState<DraftErrors>({});

  const patch = useCallback((p: Partial<CompanyDraft>) => {
    setDraft((d) => ({ ...d, ...p }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(p)) delete next[k as DraftField];
      return next;
    });
  }, []);

  /** Setzt Inline-Fehler; liefert das erste ungültige Feld oder `null`. */
  const check = useCallback((): DraftField | null => {
    const e = validateDraft(draft);
    setErrors(e);
    return (["name", "location", "website", "services"] as const).find((k) => e[k]) ?? null;
  }, [draft]);

  return { draft, errors, patch, check, setDraft };
}

/* ───────────────────────── Daten ───────────────────────── */

/** Firmenprofil; pollt, solange die KI-Analyse läuft. Gleicher Cache-Key wie `useCompany()`. */
export function useCompanyProfile(enabled: boolean) {
  return useApiQuery("company.get", undefined, {
    enabled,
    refetchInterval: (q) => {
      const s = q.state.data?.profileStatus;
      return s === "pending" || s === "running" ? 1200 : false;
    },
  });
}

export function useCompanyMutations() {
  const qc = useQueryClient();
  const create = useApiMutation("company.create", { invalidate: ["company.get", "session.get"] });
  const update = useApiMutation("company.update", {
    onSuccess: (profile) => qc.setQueryData<CompanyProfile | null>(apiKey("company.get"), profile),
    invalidate: ["session.get"],
  });
  return { create, update };
}
