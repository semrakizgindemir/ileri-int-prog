CREATE TABLE "application_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"evaluator_user_id" uuid NOT NULL,
	"scores" jsonb NOT NULL,
	"total_score" numeric(5, 2) NOT NULL,
	"private_note" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_eval_app_evaluator" UNIQUE("application_id","evaluator_user_id"),
	CONSTRAINT "app_eval_total_score" CHECK ("application_evaluations"."total_score" between 0 and 100),
	CONSTRAINT "app_eval_note_len" CHECK ("application_evaluations"."private_note" is null or char_length("application_evaluations"."private_note") <= 2000)
);
--> statement-breakpoint
CREATE TABLE "github_snapshots" (
	"application_id" uuid PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"status" text NOT NULL,
	"public_repos" integer,
	"followers" integer,
	"total_stars" integer,
	"top_languages" jsonb,
	"computed_score" smallint,
	"error_message" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_snap_status" CHECK ("github_snapshots"."status" in ('ok', 'error', 'not_found')),
	CONSTRAINT "github_snap_score" CHECK ("github_snapshots"."computed_score" is null or "github_snapshots"."computed_score" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "selection_criteria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"weight" smallint NOT NULL,
	"max_score" smallint DEFAULT 100 NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "selection_criteria_event_name" UNIQUE("event_id","name"),
	CONSTRAINT "selection_criteria_name_len" CHECK (char_length("selection_criteria"."name") between 2 and 100),
	CONSTRAINT "selection_criteria_weight" CHECK ("selection_criteria"."weight" between 1 and 100),
	CONSTRAINT "selection_criteria_max_score" CHECK ("selection_criteria"."max_score" between 1 and 100),
	CONSTRAINT "selection_criteria_sort" CHECK ("selection_criteria"."sort_order" between 0 and 1000)
);
--> statement-breakpoint
CREATE TABLE "selection_decisions" (
	"application_id" uuid PRIMARY KEY NOT NULL,
	"event_id" uuid NOT NULL,
	"decision" text NOT NULL,
	"rank_order" integer,
	"is_manual" boolean DEFAULT false NOT NULL,
	"reason" text,
	"decided_by" uuid NOT NULL,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "selection_decision_value" CHECK ("selection_decisions"."decision" in ('accepted', 'waitlisted', 'rejected')),
	CONSTRAINT "selection_decision_manual_reason" CHECK (not "selection_decisions"."is_manual" or ("selection_decisions"."reason" is not null and char_length("selection_decisions"."reason") >= 5)),
	CONSTRAINT "selection_decision_reason_len" CHECK ("selection_decisions"."reason" is null or char_length("selection_decisions"."reason") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "application_evaluations" ADD CONSTRAINT "application_evaluations_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_evaluations" ADD CONSTRAINT "application_evaluations_evaluator_user_id_users_id_fk" FOREIGN KEY ("evaluator_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "github_snapshots" ADD CONSTRAINT "github_snapshots_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "selection_criteria" ADD CONSTRAINT "selection_criteria_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "selection_decisions" ADD CONSTRAINT "selection_decisions_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "selection_decisions" ADD CONSTRAINT "selection_decisions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "selection_decisions" ADD CONSTRAINT "selection_decisions_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "app_eval_app_idx" ON "application_evaluations" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "selection_decisions_event_idx" ON "selection_decisions" USING btree ("event_id","decision","rank_order");