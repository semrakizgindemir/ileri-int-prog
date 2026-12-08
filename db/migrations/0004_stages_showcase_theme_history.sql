CREATE TABLE "event_showcase_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"url" text,
	"image_url" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "showcase_kind" CHECK ("event_showcase_items"."kind" in ('sponsor', 'instructor', 'organizer', 'faq')),
	CONSTRAINT "showcase_title_len" CHECK (char_length("event_showcase_items"."title") between 1 and 200),
	CONSTRAINT "showcase_body_len" CHECK ("event_showcase_items"."body" is null or char_length("event_showcase_items"."body") <= 3000),
	CONSTRAINT "showcase_faq_needs_answer" CHECK ("event_showcase_items"."kind" <> 'faq' or ("event_showcase_items"."body" is not null and char_length("event_showcase_items"."body") > 0)),
	CONSTRAINT "showcase_url_https" CHECK ("event_showcase_items"."url" is null or "event_showcase_items"."url" ~ '^https://[^\s]+$'),
	CONSTRAINT "showcase_image_https" CHECK ("event_showcase_items"."image_url" is null or "event_showcase_items"."image_url" ~ '^https://[^\s]+$'),
	CONSTRAINT "showcase_sort_range" CHECK ("event_showcase_items"."sort_order" between 0 and 1000)
);
--> statement-breakpoint
CREATE TABLE "event_stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"is_visible" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_stages_event_kind" UNIQUE("event_id","kind"),
	CONSTRAINT "event_stages_kind" CHECK ("event_stages"."kind" in ('application', 'training', 'competition', 'result')),
	CONSTRAINT "event_stages_dates_order" CHECK ("event_stages"."ends_at" is null or "event_stages"."starts_at" is null or "event_stages"."ends_at" >= "event_stages"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "event_theme_versions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "event_theme_versions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"event_id" uuid NOT NULL,
	"palette" text NOT NULL,
	"font" text NOT NULL,
	"home_layout" text NOT NULL,
	"hero_title" text,
	"logo_url" text,
	"cover_url" text,
	"background_url" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_themes" ADD COLUMN "background_url" text;--> statement-breakpoint
ALTER TABLE "event_showcase_items" ADD CONSTRAINT "event_showcase_items_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_stages" ADD CONSTRAINT "event_stages_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_theme_versions" ADD CONSTRAINT "event_theme_versions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "showcase_event_kind_idx" ON "event_showcase_items" USING btree ("event_id","kind","sort_order");--> statement-breakpoint
CREATE INDEX "theme_versions_event_idx" ON "event_theme_versions" USING btree ("event_id","id");--> statement-breakpoint
ALTER TABLE "event_themes" ADD CONSTRAINT "themes_background_https" CHECK ("event_themes"."background_url" is null or "event_themes"."background_url" ~ '^https://[^\s]+$');--> statement-breakpoint
-- Tema geçmişi değişmez: güncelleme/silme veritabanı seviyesinde engellenir (PDF 02: "Geçmiş temalar korunur").
CREATE FUNCTION theme_versions_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'event_theme_versions yalnizca ekleme kabul eder (% engellendi)', TG_OP;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER theme_versions_no_update_delete
BEFORE UPDATE OR DELETE ON event_theme_versions
FOR EACH ROW EXECUTE FUNCTION theme_versions_immutable();
