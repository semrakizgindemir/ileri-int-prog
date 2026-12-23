ALTER TABLE "files" DROP CONSTRAINT "files_purpose";--> statement-breakpoint
ALTER TABLE "media_items" DROP CONSTRAINT "media_items_url_https";--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "location" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "contact" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "technologies" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "how_to_play" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "member_tasks" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "cover_url" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "screenshots" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "video_url" text;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "download_url" text;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "logo_url" text;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "profile" text;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_purpose" CHECK ("files"."purpose" in ('transcript', 'media', 'public_image'));--> statement-breakpoint
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_url" CHECK ("media_items"."image_url" ~ '^(https://[^[:space:]]+|/api/images/[0-9a-f-]{36})$');--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_cover_url" CHECK ("games"."cover_url" is null or "games"."cover_url" ~ '^(https://[^[:space:]]+|/api/images/[0-9a-f-]{36})$');--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_links_https" CHECK (("games"."video_url" is null or "games"."video_url" ~ '^https://[^[:space:]]+$') and ("games"."download_url" is null or "games"."download_url" ~ '^https://[^[:space:]]+$'));--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_screenshots_max" CHECK (jsonb_array_length("games"."screenshots") <= 6);--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_logo_url" CHECK ("teams"."logo_url" is null or "teams"."logo_url" ~ '^(https://[^[:space:]]+|/api/images/[0-9a-f-]{36})$');--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_profile_len" CHECK ("teams"."profile" is null or char_length("teams"."profile") <= 500);