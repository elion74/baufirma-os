CREATE TABLE "company_pipeline" (
	"company_id" uuid PRIMARY KEY NOT NULL,
	"profile_status" varchar(20) DEFAULT 'idle' NOT NULL,
	"profile_error" text,
	"profile_updated_at" timestamp with time zone,
	"matching_status" varchar(20) DEFAULT 'idle' NOT NULL,
	"matching_error" text,
	"matching_updated_at" timestamp with time zone,
	"evaluated" integer DEFAULT 0 NOT NULL,
	"match_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_activity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"kind" varchar(20) NOT NULL,
	"count" integer,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"anon_number" integer NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"excluded" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "presentation_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(200) NOT NULL,
	"status" varchar(20) DEFAULT 'open' NOT NULL,
	"join_token" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "presentation_state" (
	"id" integer PRIMARY KEY NOT NULL,
	"mode" varchar(20) DEFAULT 'pitch' NOT NULL,
	"slide" integer DEFAULT 0 NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "company_pipeline" ADD CONSTRAINT "company_pipeline_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_activity" ADD CONSTRAINT "event_activity_event_id_presentation_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."presentation_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_activity" ADD CONSTRAINT "event_activity_participant_id_event_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."event_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_participants" ADD CONSTRAINT "event_participants_event_id_presentation_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."presentation_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_participants" ADD CONSTRAINT "event_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_activity_event_at_idx" ON "event_activity" USING btree ("event_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "event_participants_event_user_uidx" ON "event_participants" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "event_participants_event_number_uidx" ON "event_participants" USING btree ("event_id","anon_number");--> statement-breakpoint
CREATE INDEX "event_participants_user_idx" ON "event_participants" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "presentation_events_join_token_uidx" ON "presentation_events" USING btree ("join_token");--> statement-breakpoint
CREATE UNIQUE INDEX "presentation_events_one_open_uidx" ON "presentation_events" USING btree ("status") WHERE "presentation_events"."status" = 'open';--> statement-breakpoint
CREATE INDEX "presentation_events_created_at_idx" ON "presentation_events" USING btree ("created_at");