CREATE TABLE "application_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"label" text NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "application_questions_event_label" UNIQUE("event_id","label"),
	CONSTRAINT "application_questions_label_len" CHECK (char_length("application_questions"."label") between 2 and 200)
);
--> statement-breakpoint
ALTER TABLE "creative_inputs" DROP CONSTRAINT "creative_inputs_sentence_len";--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "answers" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "application_questions" ADD CONSTRAINT "application_questions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creative_inputs" ADD CONSTRAINT "creative_inputs_sentence_len" CHECK ("creative_inputs"."sentence" = '' or char_length("creative_inputs"."sentence") between 3 and 500);