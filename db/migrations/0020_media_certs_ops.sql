CREATE TABLE "equipment_loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"loaned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"returned_at" timestamp with time zone,
	CONSTRAINT "equipment_loans_qty" CHECK ("equipment_loans"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "meals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"served_at" timestamp with time zone NOT NULL,
	"title" text NOT NULL,
	"menu" text,
	"headcount" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "meals_headcount" CHECK ("meals"."headcount" >= 0)
);
--> statement-breakpoint
CREATE TABLE "organizer_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"title" text NOT NULL,
	"assignee_id" uuid,
	"due_at" timestamp with time zone,
	"status" text DEFAULT 'todo' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizer_tasks_status" CHECK ("organizer_tasks"."status" in ('todo', 'doing', 'done')),
	CONSTRAINT "organizer_tasks_title" CHECK (char_length("organizer_tasks"."title") between 2 and 200)
);
--> statement-breakpoint
CREATE TABLE "certificate_templates" (
	"event_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"signer" text DEFAULT '' NOT NULL,
	"updated_by" uuid NOT NULL,
	CONSTRAINT "certificate_templates_event_id_kind_pk" PRIMARY KEY("event_id","kind"),
	CONSTRAINT "certificate_templates_kind" CHECK ("certificate_templates"."kind" in ('participant', 'winner', 'instructor', 'assistant', 'jury')),
	CONSTRAINT "certificate_templates_len" CHECK (char_length("certificate_templates"."title") between 2 and 80 and char_length("certificate_templates"."body") between 10 and 600 and char_length("certificate_templates"."signer") <= 120)
);
--> statement-breakpoint
CREATE TABLE "media_tags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"media_id" uuid NOT NULL,
	"user_id" uuid,
	"team_id" uuid,
	"created_by" uuid NOT NULL,
	CONSTRAINT "media_tags_user" UNIQUE("media_id","user_id"),
	CONSTRAINT "media_tags_team" UNIQUE("media_id","team_id"),
	CONSTRAINT "media_tags_target" CHECK (num_nonnulls("media_tags"."user_id", "media_tags"."team_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "certificates" DROP CONSTRAINT "certificates_kind";--> statement-breakpoint
ALTER TABLE "media_items" ADD COLUMN "kind" text DEFAULT 'photo' NOT NULL;--> statement-breakpoint
ALTER TABLE "equipment_loans" ADD CONSTRAINT "equipment_loans_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_loans" ADD CONSTRAINT "equipment_loans_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_loans" ADD CONSTRAINT "equipment_loans_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meals" ADD CONSTRAINT "meals_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_tasks" ADD CONSTRAINT "organizer_tasks_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_tasks" ADD CONSTRAINT "organizer_tasks_assignee_id_users_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificate_templates" ADD CONSTRAINT "certificate_templates_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificate_templates" ADD CONSTRAINT "certificate_templates_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_media_id_media_items_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "equipment_loans_item_idx" ON "equipment_loans" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "meals_event_idx" ON "meals" USING btree ("event_id","served_at");--> statement-breakpoint
CREATE INDEX "organizer_tasks_event_idx" ON "organizer_tasks" USING btree ("event_id");--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_kind" CHECK ("certificates"."kind" in ('participant', 'winner', 'instructor', 'assistant', 'jury'));--> statement-breakpoint
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_kind" CHECK ("media_items"."kind" = 'photo' or ("media_items"."kind" = 'video' and "media_items"."image_url" like 'https://%'));--> statement-breakpoint
-- Teslim edilen ekipman stoktan fazla olamaz (uygulamayı atlayan yazma da reddedilir).
CREATE FUNCTION check_equipment_stock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  item uuid;
BEGIN
  -- IF şart: CASE, olmayan sütuna yapılan başvuruyu da derlemeye çalışır.
  IF TG_TABLE_NAME = 'inventory_items' THEN item := NEW.id; ELSE item := NEW.item_id; END IF;
  IF (SELECT coalesce(sum(quantity), 0) FROM equipment_loans WHERE item_id = item AND returned_at IS NULL)
     > (SELECT quantity FROM inventory_items WHERE id = item FOR UPDATE) THEN
    RAISE EXCEPTION 'equipment_stock_exceeded' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER equipment_loans_stock AFTER INSERT OR UPDATE ON equipment_loans FOR EACH ROW EXECUTE FUNCTION check_equipment_stock();
--> statement-breakpoint
CREATE TRIGGER inventory_items_stock AFTER UPDATE OF quantity ON inventory_items FOR EACH ROW EXECUTE FUNCTION check_equipment_stock();
