"use client";

import type { BeamerStats, PresentationEvent, PresentationState, SystemStatus, TeamParticipant } from "@/shared/contracts/presentation";
import type { StatePatch } from "../model/state";
import { teamApi } from "./team-api";

/**
 * Datenquelle für Beamer, Control Room und Notizen.
 *  - live:    Team-Prozeduren des Backends (Produktion)
 *  - fixture: simulierter Server NUR in der Entwicklung (`?fixture=…`, NODE_ENV !== "production").
 *             Im Produktions-Build wird der Zweig samt Import entfernt.
 */
export type PresentSource = {
  kind: "live" | "fixture";
  /** Kennzeichnung für den Control Room (z. B. „Fixture: 30 Teilnehmer“) */
  label: string | null;
  stateGet(): Promise<PresentationState>;
  stateSet(patch: StatePatch): Promise<PresentationState>;
  eventsCurrent(): Promise<PresentationEvent | null>;
  eventsPrepare(input: { title: string }): Promise<PresentationEvent>;
  eventsClose(): Promise<unknown>;
  participants(): Promise<TeamParticipant[]>;
  exclude(input: { participantId: string; excluded: boolean }): Promise<unknown>;
  beamer(): Promise<BeamerStats>;
  system(): Promise<SystemStatus>;
};

const liveSource: PresentSource = { kind: "live", label: null, ...teamApi };

let cached: Promise<PresentSource> | null = null;

export function loadSource(): Promise<PresentSource> {
  if (cached) return cached;
  cached = (async () => {
    if (process.env.NODE_ENV !== "production") {
      const name = new URLSearchParams(window.location.search).get("fixture");
      if (name) {
        const { createFixtureSource } = await import("./fixture-source");
        return createFixtureSource(name);
      }
    }
    return liveSource;
  })();
  return cached;
}
