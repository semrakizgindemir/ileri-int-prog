ALTER TABLE "event_themes" DROP CONSTRAINT "themes_palette";--> statement-breakpoint
ALTER TABLE "event_themes" ALTER COLUMN "palette" SET DEFAULT 'yagmur';--> statement-breakpoint
ALTER TABLE "event_themes" ADD CONSTRAINT "themes_palette" CHECK ("event_themes"."palette" in ('yagmur', 'sis', 'sonbahar', 'poster', 'night', 'retro'));