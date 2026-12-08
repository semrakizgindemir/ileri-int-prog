CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"student_status" text DEFAULT 'pending' NOT NULL,
	"full_name" text NOT NULL,
	"student_no" text NOT NULL,
	"phone" text NOT NULL,
	"faculty_id" uuid NOT NULL,
	"department_id" uuid NOT NULL,
	"grade" smallint NOT NULL,
	"gpa" numeric(3, 2) NOT NULL,
	"category" text NOT NULL,
	"transcript_file_id" uuid NOT NULL,
	"github_username" text,
	"portfolio_url" text,
	"experience" text,
	"technologies" text,
	"motivation" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "applications_transcript_file_id_unique" UNIQUE("transcript_file_id"),
	CONSTRAINT "applications_event_user" UNIQUE("event_id","user_id"),
	CONSTRAINT "applications_status" CHECK ("applications"."status" in ('submitted', 'accepted', 'waitlisted', 'rejected', 'withdrawn')),
	CONSTRAINT "applications_student_status" CHECK ("applications"."student_status" in ('pending', 'verified', 'rejected')),
	CONSTRAINT "applications_category" CHECK ("applications"."category" in ('programmer', 'designer')),
	CONSTRAINT "applications_grade" CHECK ("applications"."grade" between 0 and 6),
	CONSTRAINT "applications_gpa" CHECK ("applications"."gpa" between 0 and 4),
	CONSTRAINT "applications_student_no" CHECK ("applications"."student_no" ~ '^[0-9]{5,15}$'),
	CONSTRAINT "applications_github" CHECK ("applications"."github_username" is null or "applications"."github_username" ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$'),
	CONSTRAINT "applications_portfolio_https" CHECK ("applications"."portfolio_url" is null or "applications"."portfolio_url" ~ '^https://[^\s]+$'),
	CONSTRAINT "applications_text_len" CHECK (char_length("applications"."full_name") between 2 and 100 and ("applications"."experience" is null or char_length("applications"."experience") <= 2000) and ("applications"."technologies" is null or char_length("applications"."technologies") <= 500) and ("applications"."motivation" is null or char_length("applications"."motivation") <= 3000))
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"faculty_id" uuid NOT NULL,
	"name" text NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "departments_faculty_name" UNIQUE("faculty_id","name")
);
--> statement-breakpoint
CREATE TABLE "faculties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "faculties_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_faculty_id_faculties_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_transcript_file_id_files_id_fk" FOREIGN KEY ("transcript_file_id") REFERENCES "public"."files"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_faculty_id_faculties_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "applications_event_student_no_active" ON "applications" USING btree ("event_id","student_no") WHERE "applications"."status" not in ('withdrawn', 'rejected');--> statement-breakpoint
CREATE INDEX "applications_event_status_idx" ON "applications" USING btree ("event_id","status");