import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  beamerStatsSchema,
  presentationEventSchema,
  presentationStatePatchSchema,
  presentationStateSchema,
  systemStatusSchema,
  teamParticipantSchema,
} from "@/shared/contracts";
import { createTRPCRouter, teamProcedure } from "@/shared/api/trpc";
import {
  closeEvent,
  findCurrentEvent,
  getPresentationState,
  listEvents,
  prepareEvent,
  setPresentationState,
  toEventContract,
} from "@/modules/events/service";
import {
  buildBeamerStats,
  buildSystemStatus,
  invalidateBeamerCache,
  listTeamParticipants,
  setParticipantExcluded,
} from "./service";

export const teamRouter = createTRPCRouter({
  state: createTRPCRouter({
    get: teamProcedure.output(presentationStateSchema).query(() => getPresentationState()),
    set: teamProcedure
      .input(presentationStatePatchSchema)
      .output(presentationStateSchema)
      .mutation(({ input }) => setPresentationState(input)),
  }),

  events: createTRPCRouter({
    /** aktuelle (nicht archivierte) Session: offen oder bereits geschlossen; null, wenn keine vorbereitet ist */
    current: teamProcedure
      .output(presentationEventSchema.nullable())
      .query(async () => {
        const event = await findCurrentEvent();
        return event ? toEventContract(event) : null;
      }),
    list: teamProcedure
      .output(z.array(presentationEventSchema))
      .query(async () => (await listEvents()).map(toEventContract)),
    prepare: teamProcedure
      .input(z.object({ title: z.string().trim().min(1).max(200).default("Live-Präsentation") }).default({ title: "Live-Präsentation" }))
      .output(presentationEventSchema)
      .mutation(async ({ input }) => {
        const event = await prepareEvent(input.title);
        invalidateBeamerCache();
        return toEventContract(event);
      }),
    close: teamProcedure.output(presentationEventSchema.nullable()).mutation(async () => {
      const event = await closeEvent();
      invalidateBeamerCache();
      return event ? toEventContract(event) : null;
    }),
  }),

  /** Abweichung vom Plan: tRPC erlaubt keinen Knoten, der zugleich Prozedur und Router ist → `participants.list` */
  participants: createTRPCRouter({
    list: teamProcedure.output(z.array(teamParticipantSchema)).query(() => listTeamParticipants()),
    exclude: teamProcedure
      .input(z.object({ participantId: z.string().uuid(), excluded: z.boolean() }))
      .output(z.object({ participantId: z.string().uuid(), excluded: z.boolean() }))
      .mutation(async ({ input }) => {
        if (!(await setParticipantExcluded(input.participantId, input.excluded))) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Teilnehmer in der aktuellen Session nicht gefunden." });
        }
        return input;
      }),
  }),

  beamer: teamProcedure.output(beamerStatsSchema).query(() => buildBeamerStats()),

  system: teamProcedure.output(systemStatusSchema).query(() => buildSystemStatus()),
});
