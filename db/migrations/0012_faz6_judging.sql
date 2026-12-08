CREATE TABLE "award_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"award_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"place" integer,
	"note" text,
	CONSTRAINT "award_results_award_game" UNIQUE("award_id","game_id")
);
--> statement-breakpoint
CREATE TABLE "awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"rank_n" integer,
	"criterion_id" uuid,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "awards_kind" CHECK ("awards"."kind" in ('overall_rank', 'criterion', 'public_favorite', 'special'))
);
--> statement-breakpoint
CREATE TABLE "jury_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"juror_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"assigned_by" uuid NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jury_assignments_juror_game" UNIQUE("juror_id","game_id")
);
--> statement-breakpoint
CREATE TABLE "jury_criteria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"weight" smallint NOT NULL,
	"min_score" smallint DEFAULT 0 NOT NULL,
	"max_score" smallint DEFAULT 10 NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jury_criteria_event_key" UNIQUE("event_id","key"),
	CONSTRAINT "jury_criteria_weight" CHECK ("jury_criteria"."weight" between 1 and 100),
	CONSTRAINT "jury_criteria_range" CHECK ("jury_criteria"."max_score" > "jury_criteria"."min_score" and "jury_criteria"."min_score" >= 0 and "jury_criteria"."max_score" <= 100)
);
--> statement-breakpoint
CREATE TABLE "jury_criteria_sets" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"locked_at" timestamp with time zone,
	"locked_by" uuid,
	"announce_at" timestamp with time zone,
	"results_published" boolean DEFAULT false NOT NULL,
	"voting_opens_at" timestamp with time zone,
	"voting_closes_at" timestamp with time zone,
	CONSTRAINT "jury_sets_status" CHECK ("jury_criteria_sets"."status" in ('draft', 'locked'))
);
--> statement-breakpoint
CREATE TABLE "jury_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"juror_id" uuid NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"feedback" text,
	"approved_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jury_eval_game_juror" UNIQUE("game_id","juror_id"),
	CONSTRAINT "jury_eval_status" CHECK ("jury_evaluations"."status" in ('draft', 'approved'))
);
--> statement-breakpoint
CREATE TABLE "jury_scores" (
	"evaluation_id" uuid NOT NULL,
	"criterion_id" uuid NOT NULL,
	"score" numeric(5, 2) NOT NULL,
	CONSTRAINT "jury_scores_evaluation_id_criterion_id_pk" PRIMARY KEY("evaluation_id","criterion_id")
);
--> statement-breakpoint
CREATE TABLE "public_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"voted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "public_votes_event_user" UNIQUE("event_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "award_results" ADD CONSTRAINT "award_results_award_id_awards_id_fk" FOREIGN KEY ("award_id") REFERENCES "public"."awards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "award_results" ADD CONSTRAINT "award_results_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_criterion_id_jury_criteria_id_fk" FOREIGN KEY ("criterion_id") REFERENCES "public"."jury_criteria"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_assignments" ADD CONSTRAINT "jury_assignments_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_assignments" ADD CONSTRAINT "jury_assignments_juror_id_users_id_fk" FOREIGN KEY ("juror_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_assignments" ADD CONSTRAINT "jury_assignments_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_assignments" ADD CONSTRAINT "jury_assignments_assigned_by_users_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_criteria" ADD CONSTRAINT "jury_criteria_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_criteria_sets" ADD CONSTRAINT "jury_criteria_sets_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_criteria_sets" ADD CONSTRAINT "jury_criteria_sets_locked_by_users_id_fk" FOREIGN KEY ("locked_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_evaluations" ADD CONSTRAINT "jury_evaluations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_evaluations" ADD CONSTRAINT "jury_evaluations_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_evaluations" ADD CONSTRAINT "jury_evaluations_juror_id_users_id_fk" FOREIGN KEY ("juror_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_scores" ADD CONSTRAINT "jury_scores_evaluation_id_jury_evaluations_id_fk" FOREIGN KEY ("evaluation_id") REFERENCES "public"."jury_evaluations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jury_scores" ADD CONSTRAINT "jury_scores_criterion_id_jury_criteria_id_fk" FOREIGN KEY ("criterion_id") REFERENCES "public"."jury_criteria"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_votes" ADD CONSTRAINT "public_votes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_votes" ADD CONSTRAINT "public_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "public_votes" ADD CONSTRAINT "public_votes_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "public_votes_event_game_idx" ON "public_votes" USING btree ("event_id","game_id");