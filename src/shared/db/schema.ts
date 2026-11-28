import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  isAnonymous: boolean("is_anonymous").default(true).notNull(),
  ...timestamps,
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("sessions_token_hash_uidx").on(table.tokenHash),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 200 }).notNull(),
    website: text("website"),
    street: varchar("street", { length: 200 }),
    postalCode: varchar("postal_code", { length: 20 }),
    city: varchar("city", { length: 120 }).notNull(),
    countryCode: varchar("country_code", { length: 2 }).default("DE").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    services: jsonb("services").$type<string[]>().default([]).notNull(),
    capacity: text("capacity"),
    aiProfile: jsonb("ai_profile").$type<Record<string, unknown>>(),
    ...timestamps,
  },
  (table) => [uniqueIndex("companies_user_id_uidx").on(table.userId)],
);

export const tenders = pgTable(
  "tenders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    publicationNumber: varchar("publication_number", { length: 40 }).notNull(),
    title: text("title").notNull(),
    description: text("description"),
    buyerName: text("buyer_name"),
    cpvCodes: jsonb("cpv_codes").$type<string[]>().default([]).notNull(),
    nutsCodes: jsonb("nuts_codes").$type<string[]>().default([]).notNull(),
    countryCode: varchar("country_code", { length: 2 }).default("DE").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    deadline: timestamp("deadline", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    sourceUrl: text("source_url").notNull(),
    rawData: jsonb("raw_data").$type<Record<string, unknown>>().notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("tenders_publication_number_uidx").on(table.publicationNumber),
    index("tenders_deadline_idx").on(table.deadline),
  ],
);

export const importRuns = pgTable("import_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestedByUserId: uuid("requested_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  status: varchar("status", { length: 20 }).notNull(),
  query: text("query").notNull(),
  fetchedCount: integer("fetched_count").default(0).notNull(),
  insertedCount: integer("inserted_count").default(0).notNull(),
  updatedCount: integer("updated_count").default(0).notNull(),
  errorMessage: text("error_message"),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    tenderId: uuid("tender_id")
      .notNull()
      .references(() => tenders.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    reason: text("reason").notNull(),
    matchingServices: jsonb("matching_services")
      .$type<string[]>()
      .default([])
      .notNull(),
    risks: jsonb("risks").$type<string[]>().default([]).notNull(),
    recommendation: text("recommendation").notNull(),
    model: varchar("model", { length: 120 }).notNull(),
    rawAnalysis: jsonb("raw_analysis").$type<Record<string, unknown>>().notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("matches_company_tender_uidx").on(table.companyId, table.tenderId),
    index("matches_company_score_idx").on(table.companyId, table.score),
  ],
);

export const opportunityStatus = pgEnum("opportunity_status", [
  "interesting",
  "reviewing",
  "contacted",
  "offer_created",
  "won",
  "lost",
]);

export const opportunities = pgTable(
  "opportunities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    tenderId: uuid("tender_id")
      .notNull()
      .references(() => tenders.id, { onDelete: "cascade" }),
    status: opportunityStatus("status").default("interesting").notNull(),
    notes: text("notes"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("opportunities_company_tender_uidx").on(
      table.companyId,
      table.tenderId,
    ),
    index("opportunities_company_status_idx").on(table.companyId, table.status),
  ],
);

export const contacts = pgTable("contacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  opportunityId: uuid("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 80 }),
  organisation: varchar("organisation", { length: 200 }),
  ...timestamps,
});

export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  opportunityId: uuid("opportunity_id")
    .notNull()
    .references(() => opportunities.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 40 }).notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  model: varchar("model", { length: 120 }),
  ...timestamps,
});

/* ───────── Pipeline-Status je Unternehmen (KI-Profil + Matching) ───────── */

export const companyPipeline = pgTable("company_pipeline", {
  companyId: uuid("company_id")
    .primaryKey()
    .references(() => companies.id, { onDelete: "cascade" }),
  /** idle | running | done | error */
  profileStatus: varchar("profile_status", { length: 20 }).default("idle").notNull(),
  profileError: text("profile_error"),
  profileUpdatedAt: timestamp("profile_updated_at", { withTimezone: true }),
  /** idle | queued | running | done | error */
  matchingStatus: varchar("matching_status", { length: 20 }).default("idle").notNull(),
  matchingError: text("matching_error"),
  matchingUpdatedAt: timestamp("matching_updated_at", { withTimezone: true }),
  /** bewertete Ausschreibungen im letzten Lauf */
  evaluated: integer("evaluated").default(0).notNull(),
  /** Treffer mit Score >= MATCH_THRESHOLD nach dem letzten Lauf */
  matchCount: integer("match_count").default(0).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ───────── Live-Präsentation ───────── */

export const presentationEvents = pgTable(
  "presentation_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 200 }).notNull(),
    /** open | closed | archived */
    status: varchar("status", { length: 20 }).default("open").notNull(),
    /** zufällig, 128 bit, base64url */
    joinToken: varchar("join_token", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("presentation_events_join_token_uidx").on(table.joinToken),
    // höchstens eine offene Session
    uniqueIndex("presentation_events_one_open_uidx")
      .on(table.status)
      .where(sql`${table.status} = 'open'`),
    index("presentation_events_created_at_idx").on(table.createdAt),
  ],
);

export const eventParticipants = pgTable(
  "event_participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => presentationEvents.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** fortlaufend je Event, ergibt das Label „Teilnehmer N“ */
    anonNumber: integer("anon_number").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
    excluded: boolean("excluded").default(false).notNull(),
  },
  (table) => [
    uniqueIndex("event_participants_event_user_uidx").on(table.eventId, table.userId),
    uniqueIndex("event_participants_event_number_uidx").on(table.eventId, table.anonNumber),
    index("event_participants_user_idx").on(table.userId),
  ],
);

/** Echte Ereignisse für die Aktivitätsleiste des Beamers (Beitritt, Profil fertig, Matching fertig, Fehler) */
export const eventActivity = pgTable(
  "event_activity",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => presentationEvents.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => eventParticipants.id, { onDelete: "cascade" }),
    /** joined | profiled | matched | error */
    kind: varchar("kind", { length: 20 }).notNull(),
    count: integer("count"),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("event_activity_event_at_idx").on(table.eventId, table.at)],
);

/** Präsentationszustand (genau eine Zeile, id = 1); übersteht Neustarts */
export const presentationState = pgTable("presentation_state", {
  id: integer("id").primaryKey(),
  /** pitch | invite | map | closing */
  mode: varchar("mode", { length: 20 }).default("pitch").notNull(),
  slide: integer("slide").default(0).notNull(),
  demo: boolean("demo").default(false).notNull(),
  version: integer("version").default(0).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Session = typeof sessions.$inferSelect;
export type Company = typeof companies.$inferSelect;
export type Tender = typeof tenders.$inferSelect;
export type Opportunity = typeof opportunities.$inferSelect;
export type CompanyPipeline = typeof companyPipeline.$inferSelect;
export type PresentationEventRecord = typeof presentationEvents.$inferSelect;
export type EventParticipant = typeof eventParticipants.$inferSelect;
