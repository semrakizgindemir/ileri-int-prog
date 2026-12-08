-- 1) Onaylı jüri değerlendirmesinde puanlar değiştirilemez (kabul 14 DB güvencesi)
CREATE FUNCTION jury_scores_locked_guard() RETURNS trigger AS $$
DECLARE
  v_eval_id uuid;
  v_status text;
BEGIN
  v_eval_id := COALESCE(NEW.evaluation_id, OLD.evaluation_id);
  SELECT status INTO v_status FROM jury_evaluations WHERE id = v_eval_id;
  IF v_status = 'approved' THEN
    RAISE EXCEPTION 'approved_evaluation_locked' USING ERRCODE = '23514';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER jury_scores_no_edit_when_approved
BEFORE INSERT OR UPDATE OR DELETE ON jury_scores
FOR EACH ROW EXECUTE FUNCTION jury_scores_locked_guard();
--> statement-breakpoint
-- 2) Kilitli jüri kriter seti değiştirilemez (kabul 15 DB güvencesi)
CREATE FUNCTION jury_criteria_locked_guard() RETURNS trigger AS $$
DECLARE
  v_event_id uuid;
  v_status text;
BEGIN
  v_event_id := COALESCE(NEW.event_id, OLD.event_id);
  SELECT status INTO v_status FROM jury_criteria_sets WHERE event_id = v_event_id;
  IF v_status = 'locked' THEN
    RAISE EXCEPTION 'criteria_set_locked' USING ERRCODE = '23514';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER jury_criteria_no_edit_when_locked
BEFORE INSERT OR UPDATE OR DELETE ON jury_criteria
FOR EACH ROW EXECUTE FUNCTION jury_criteria_locked_guard();
