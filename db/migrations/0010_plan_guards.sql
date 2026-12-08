-- 1) Onaylı/ödenmiş hakedişlerin değiştirilemezliği (kabul 16 DB güvencesi)
CREATE FUNCTION payroll_entry_immutable() RETURNS trigger AS $$
BEGIN
  IF OLD.status IN ('approved', 'paid') THEN
    IF NEW.planned_minutes IS DISTINCT FROM OLD.planned_minutes
       OR NEW.actual_minutes IS DISTINCT FROM OLD.actual_minutes
       OR NEW.hourly_rate IS DISTINCT FROM OLD.hourly_rate
       OR NEW.gross_amount IS DISTINCT FROM OLD.gross_amount
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.session_id IS DISTINCT FROM OLD.session_id
       OR (OLD.status = 'paid' AND NEW.status IS DISTINCT FROM 'paid')
       OR (OLD.status = 'approved' AND NEW.status NOT IN ('approved', 'paid')) THEN
      RAISE EXCEPTION 'approved_payroll_immutable' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER payroll_entries_guard
BEFORE UPDATE ON payroll_entries
FOR EACH ROW EXECUTE FUNCTION payroll_entry_immutable();
--> statement-breakpoint
-- 2) Hakediş düzeltme kayıtları yalnızca ekleme (append-only, kabul 17 DB güvencesi)
CREATE FUNCTION payroll_adjustments_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'payroll_adjustments yalnizca ekleme kabul eder (% engellendi)', TG_OP USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER payroll_adjustments_no_update_delete
BEFORE UPDATE OR DELETE ON payroll_adjustments
FOR EACH ROW EXECUTE FUNCTION payroll_adjustments_append_only();
--> statement-breakpoint
-- 3) Kabul kontenjanı DB tetikleyicisi (kabul 02 DB güvencesi — servisi atlayan ham SQL yazmasını da engeller)
CREATE FUNCTION admission_offers_capacity_guard() RETURNS trigger AS $$
DECLARE
  v_quota integer;
  v_key text;
  v_default integer;
  v_active integer;
BEGIN
  IF NEW.status IN ('pending', 'confirmed') THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('admission:' || NEW.event_id::text || ':' || NEW.category, 0));
    IF NEW.category = 'designer' THEN
      v_key := 'quota.designer';
      v_default := 20;
    ELSE
      v_key := 'quota.programmer';
      v_default := 40;
    END IF;
    SELECT COALESCE((SELECT (value)::text::integer FROM event_settings WHERE event_id = NEW.event_id AND key = v_key), v_default)
      INTO v_quota;
    SELECT count(*) INTO v_active
      FROM admission_offers
      WHERE event_id = NEW.event_id
        AND category = NEW.category
        AND status IN ('pending', 'confirmed')
        AND id IS DISTINCT FROM NEW.id;
    IF v_active >= v_quota THEN
      RAISE EXCEPTION 'capacity_exceeded' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER admission_offers_capacity_check
BEFORE INSERT OR UPDATE OF status ON admission_offers
FOR EACH ROW EXECUTE FUNCTION admission_offers_capacity_guard();
