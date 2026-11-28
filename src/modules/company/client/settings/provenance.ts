"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Herkunft von Leistungen/Spezialisierungen. Das Backend unterscheidet nicht zwischen
 * eigenen und erkannten Einträgen – wir merken uns lokal, was in den Einstellungen
 * selbst hinzugefügt wurde. Alles andere unter „Spezialisierungen“ stammt aus der Analyse.
 */
export type Origin = "user" | "detected";

type Store = { services: string[]; specializations: string[] };
const key = (companyId: string) => `fs_settings_origin:${companyId}`;
const EVENT = "fs-settings-origin";
const norm = (v: string) => v.trim().toLowerCase();

export function readOrigins(companyId: string): Store {
  try {
    const raw = window.localStorage.getItem(key(companyId));
    const s = raw ? (JSON.parse(raw) as Partial<Store>) : {};
    return { services: s.services ?? [], specializations: s.specializations ?? [] };
  } catch {
    return { services: [], specializations: [] };
  }
}

/** Neu hinzugefügte Einträge als „von Ihnen“ vermerken. */
export function rememberUserItems(companyId: string, field: keyof Store, items: string[]) {
  if (!items.length) return;
  try {
    const s = readOrigins(companyId);
    s[field] = Array.from(new Set([...s[field], ...items.map(norm)]));
    window.localStorage.setItem(key(companyId), JSON.stringify(s));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* privater Modus – Herkunft bleibt unbekannt */
  }
}

export function isUserItem(store: Store, field: keyof Store, v: string): boolean {
  return store[field].includes(norm(v));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** Gemerkte Herkunft (SSR: leer). */
export function useOrigins(companyId: string): Store {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key(companyId)) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  return useMemo(() => {
    void raw;
    return typeof window === "undefined" ? { services: [], specializations: [] } : readOrigins(companyId);
  }, [raw, companyId]);
}
