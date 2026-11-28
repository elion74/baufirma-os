"use client";

import superjson from "superjson";
import { z } from "zod";
import {
  beamerStatsSchema,
  presentationEventSchema,
  presentationStatePatchSchema,
  presentationStateSchema,
  systemStatusSchema,
  teamParticipantSchema,
  type BeamerStats,
  type PresentationEvent,
  type PresentationState,
  type SystemStatus,
  type TeamParticipant,
} from "@/shared/contracts/presentation";
import type { StatePatch } from "../model/state";

/**
 * Typisierter Client für die Team-Prozeduren (tRPC 11 über HTTP, superjson, ohne Batching).
 * Unabhängig vom Router-Typ: Jede Antwort wird gegen das Vertrags-Schema geprüft.
 *
 *   Query:    GET  /api/trpc/<pfad>?input=<superjson>
 *   Mutation: POST /api/trpc/<pfad>   Body: <superjson>
 */

const ENDPOINT = "/api/trpc";
const TIMEOUT_MS = 8000;

export class TeamApiError extends Error {
  constructor(
    message: string,
    /** tRPC-Code (UNAUTHORIZED, NOT_FOUND, …) bzw. NETWORK, TIMEOUT, CONTRACT_MISMATCH */
    public code: string,
    public status: number,
  ) {
    super(message);
    this.name = "TeamApiError";
  }
}

export const isAuthError = (e: unknown) => e instanceof TeamApiError && (e.code === "UNAUTHORIZED" || e.code === "FORBIDDEN");

type Kind = "query" | "mutation";

async function call<T>(kind: Kind, path: string, input: unknown, schema: z.ZodType<T>): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    const serialized = input === undefined ? undefined : JSON.stringify(superjson.serialize(input));
    if (kind === "query") {
      const qs = serialized === undefined ? "" : `?input=${encodeURIComponent(serialized)}`;
      res = await fetch(`${ENDPOINT}/${path}${qs}`, { credentials: "include", signal: ctrl.signal, cache: "no-store" });
    } else {
      res = await fetch(`${ENDPOINT}/${path}`, {
        method: "POST",
        credentials: "include",
        signal: ctrl.signal,
        headers: { "content-type": "application/json" },
        body: serialized ?? "{}",
      });
    }
  } catch (e) {
    const aborted = e instanceof DOMException && e.name === "AbortError";
    throw new TeamApiError(aborted ? "Zeitüberschreitung" : "Keine Verbindung zum Server", aborted ? "TIMEOUT" : "NETWORK", 0);
  } finally {
    clearTimeout(timer);
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    throw new TeamApiError(`Ungültige Antwort (${res.status})`, res.ok ? "CONTRACT_MISMATCH" : "HTTP_ERROR", res.status);
  }
  const envelope = body as { result?: { data?: unknown }; error?: unknown };
  if (!res.ok || envelope.error) {
    const err = decode(envelope.error) as { message?: string; data?: { code?: string } } | null;
    throw new TeamApiError(err?.message ?? `Serverfehler (${res.status})`, err?.data?.code ?? "HTTP_ERROR", res.status);
  }
  const data = decode(envelope.result?.data);
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`[foresight] Vertragsabweichung bei ${path}`, parsed.error.issues);
    throw new TeamApiError(`Antwort von ${path} entspricht nicht dem Vertrag`, "CONTRACT_MISMATCH", res.status);
  }
  return parsed.data;
}

function decode(v: unknown): unknown {
  if (v && typeof v === "object" && "json" in v) {
    try {
      return superjson.deserialize(v as Parameters<typeof superjson.deserialize>[0]);
    } catch {
      return (v as { json: unknown }).json;
    }
  }
  return v;
}

/* Der Vertrag nennt `team.participants()` und `team.participants.exclude()`. Da ein tRPC-Pfad nicht zugleich
 * Prozedur und Router sein kann, liefert das Backend `team.participants.list`. Der Client probiert diesen Pfad
 * zuerst (Rückfall `team.participants`) und merkt sich, was der Server anbietet. */
let participantsPath: string | null = null;
const PARTICIPANT_PATHS = ["team.participants.list", "team.participants"];

const participantsSchema = z.array(teamParticipantSchema);

export const teamApi = {
  stateGet: (): Promise<PresentationState> => call("query", "team.state.get", undefined, presentationStateSchema),
  stateSet: (patch: StatePatch): Promise<PresentationState> =>
    call("mutation", "team.state.set", presentationStatePatchSchema.parse(patch), presentationStateSchema),
  eventsCurrent: (): Promise<PresentationEvent | null> =>
    call("query", "team.events.current", undefined, presentationEventSchema.nullable()),
  eventsPrepare: (input: { title: string }): Promise<PresentationEvent> =>
    call("mutation", "team.events.prepare", input, presentationEventSchema),
  eventsClose: (): Promise<PresentationEvent | null> =>
    call("mutation", "team.events.close", undefined, presentationEventSchema.nullable()),
  participants: async (): Promise<TeamParticipant[]> => {
    if (participantsPath) return call("query", participantsPath, undefined, participantsSchema);
    let last: unknown = null;
    for (const p of PARTICIPANT_PATHS) {
      try {
        const r = await call("query", p, undefined, participantsSchema);
        participantsPath = p;
        return r;
      } catch (e) {
        last = e;
        if (!(e instanceof TeamApiError && e.code === "NOT_FOUND")) throw e;
      }
    }
    throw last;
  },
  exclude: (input: { participantId: string; excluded: boolean }): Promise<{ participantId: string; excluded: boolean }> =>
    call("mutation", "team.participants.exclude", input, z.object({ participantId: z.string(), excluded: z.boolean() })),
  beamer: (): Promise<BeamerStats> => call("query", "team.beamer", undefined, beamerStatsSchema),
  system: (): Promise<SystemStatus> => call("query", "team.system", undefined, systemStatusSchema),
};
