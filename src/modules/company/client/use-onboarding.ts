"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { apiKey, useApiMutation, useApiQuery } from "@/shared/api/hooks";
import { CompanyInput, type CompanyProfile } from "@/shared/view-models";
import { RADIUS_DEFAULT, type CompanyPreset } from "./presets";

/* ───────────────────────── Formular ───────────────────────── */

export type CompanyDraft = {
  name: string;
  website: string;
  location: string;
  services: string[];
  searchRadiusKm: number;
  presetKey: string | null;
};

export type DraftField = "name" | "website" | "location" | "services" | "searchRadiusKm";
export type DraftErrors = Partial<Record<DraftField, string>>;

export const STEP_FIELDS: Record<1 | 2 | 3, DraftField[]> = {
  1: ["name", "website"],
  2: ["location", "searchRadiusKm"],
  3: ["services"],
};

const MESSAGES: Record<DraftField, string> = {
  name: "Bitte geben Sie einen Firmennamen mit mindestens 2 Zeichen an.",
  website: "Das sieht nicht nach einer gültigen Web-Adresse aus, z. B. muster-bau.de.",
  location: "Bitte geben Sie einen Standort an, z. B. „Regensburg“.",
  services: "Wählen Sie mindestens eine Leistung aus.",
  searchRadiusKm: "Der Suchradius muss zwischen 10 und 300 km liegen.",
};

export const emptyDraft = (): CompanyDraft => ({
  name: "",
  website: "",
  location: "",
  services: [],
  searchRadiusKm: RADIUS_DEFAULT,
  presetKey: null,
});

function normalizeWebsite(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export function toCompanyInput(d: CompanyDraft) {
  return {
    name: d.name.trim(),
    website: normalizeWebsite(d.website),
    location: d.location.trim(),
    services: d.services,
    searchRadiusKm: Math.round(d.searchRadiusKm),
  };
}

/** Validiert gegen den Vertrag (`CompanyInput`) und übersetzt Fehler ins Deutsche. */
export function validateDraft(d: CompanyDraft, fields?: DraftField[]): DraftErrors {
  const res = CompanyInput.safeParse(toCompanyInput(d));
  const errors: DraftErrors = {};
  if (!res.success) {
    for (const issue of res.error.issues) {
      const f = issue.path[0] as DraftField | undefined;
      if (!f || errors[f]) continue;
      if (fields && !fields.includes(f)) continue;
      errors[f] =
        f === "services" && issue.code === "too_big" ? "Maximal 20 Leistungen." : MESSAGES[f];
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

  const applyPreset = useCallback((p: CompanyPreset) => {
    setDraft({
      name: p.name,
      website: p.website ?? "",
      location: p.location,
      services: [...p.services],
      searchRadiusKm: p.searchRadiusKm,
      presetKey: p.key,
    });
    setErrors({});
  }, []);

  /** true, wenn die Felder gültig sind; setzt sonst Inline-Fehler. */
  const check = useCallback(
    (fields?: DraftField[]) => {
      const e = validateDraft(draft, fields);
      setErrors(e);
      return Object.keys(e).length === 0;
    },
    [draft],
  );

  return { draft, errors, patch, applyPreset, check, setDraft };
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

/* ───────────────────────── Analyse-Stufen ───────────────────────── */

export type StageState = "waiting" | "active" | "done" | "failed";
export type Stage = { code: string; label: string; detail: string; state: StageState };

/** Stufen ausschließlich aus dem echten `profileStatus` abgeleitet – kein Fake-Fortschritt. */
export function useAnalysisStages(profile: CompanyProfile | null | undefined): Stage[] {
  return useMemo(() => {
    const s = profile?.profileStatus;
    const at = (doneWhen: boolean, activeWhen: boolean): StageState =>
      s === "failed" && !doneWhen ? "failed" : doneWhen ? "done" : activeWhen ? "active" : "waiting";
    const hasInput = !!profile;
    const running = s === "running";
    const done = s === "done";
    return [
      {
        code: "01",
        label: "Eingaben übernommen",
        detail: profile ? `${profile.services.length} Leistungen · ${profile.location.label}` : "—",
        state: hasInput ? "done" : "active",
      },
      {
        code: "02",
        label: "Website & Leistungen auswerten",
        detail: profile?.website ? new URL(profile.website).hostname : "Leistungsangaben",
        state: at(done, running || s === "pending"),
      },
      { code: "03", label: "Standorte verorten", detail: "Firmensitz & Einsatzgebiet", state: at(done, running) },
      { code: "04", label: "Profil strukturiert", detail: "Bereit zur Prüfung", state: at(done, false) },
    ];
  }, [profile]);
}
