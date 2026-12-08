-- audit_log yalnızca ekleme (append-only): güncelleme ve silme veritabanı seviyesinde engellenir (PDF 23: denetim kayıtları).
CREATE FUNCTION audit_log_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log yalnizca ekleme kabul eder (% engellendi)', TG_OP;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_log_no_update_delete
BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();
