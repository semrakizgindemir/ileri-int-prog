CREATE TABLE "event_settings" (
	"event_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_settings_event_id_key_pk" PRIMARY KEY("event_id","key")
);
--> statement-breakpoint
CREATE TABLE "event_themes" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"palette" text DEFAULT 'poster' NOT NULL,
	"font" text DEFAULT 'pixel' NOT NULL,
	"home_layout" text DEFAULT 'classic' NOT NULL,
	"hero_title" text,
	"logo_url" text,
	"cover_url" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "themes_palette" CHECK ("event_themes"."palette" in ('poster', 'night', 'retro')),
	CONSTRAINT "themes_font" CHECK ("event_themes"."font" in ('pixel', 'block', 'mono')),
	CONSTRAINT "themes_layout" CHECK ("event_themes"."home_layout" in ('classic', 'compact')),
	CONSTRAINT "themes_logo_https" CHECK ("event_themes"."logo_url" is null or "event_themes"."logo_url" ~ '^https://[^\s]+$'),
	CONSTRAINT "themes_cover_https" CHECK ("event_themes"."cover_url" is null or "event_themes"."cover_url" ~ '^https://[^\s]+$')
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "kind" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "tagline" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "rules" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "application_deadline" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "event_settings" ADD CONSTRAINT "event_settings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_themes" ADD CONSTRAINT "event_themes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_slug_format" CHECK ("events"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_year_range" CHECK ("events"."year" between 2000 and 2100);--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_dates_order" CHECK ("events"."ends_at" is null or "events"."starts_at" is null or "events"."ends_at" >= "events"."starts_at");--> statement-breakpoint
-- Faz 1'den kalan tarihsiz kayıtlar yeni kuralı ihlal ederdi: yayın dışı (taslak) yapılır, yönetici tarihleri girip yeniden yayınlar.
UPDATE "events" SET "status" = 'draft' WHERE "status" <> 'draft' AND ("starts_at" IS NULL OR "application_deadline" IS NULL);--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_published_needs_dates" CHECK ("events"."status" = 'draft' or ("events"."starts_at" is not null and "events"."application_deadline" is not null));