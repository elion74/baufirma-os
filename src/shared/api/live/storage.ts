"use client";

/**
 * Lokale Ablage für Felder, die das Backend (noch) nicht kennt.
 * Jede Stelle ist in docs/frontend/BACKEND_HANDOFF.md als REQUEST dokumentiert.
 * Zugriffe sind fehlertolerant (privater Modus, SSR).
 */
type Store = "local" | "session";

function area(kind: Store): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T, kind: Store = "local"): T {
  try {
    const raw = area(kind)?.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown, kind: Store = "local"): void {
  try {
    area(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    /* ignorieren */
  }
}

export const keys = {
  radius: (companyId: string) => `fs_radius:${companyId}`,
  confirmed: (companyId: string) => `fs_confirmed:${companyId}`,
  specializations: (companyId: string) => `fs_specs:${companyId}`,
  /** sessionStorage: Status der KI-Profil-Erzeugung */
  profileJob: (companyId: string) => `fs_profile_job:${companyId}`,
  checklistDone: (messageId: string) => `fs_checklist_done:${messageId}`,
  positions: () => `fs_positions`,
};
