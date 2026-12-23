-- Rol atanmadan önce yapılmış başvuruların sahiplerine "başvuran" rolü (PDF 01).
INSERT INTO "event_memberships" ("user_id", "event_id", "role")
SELECT "user_id", "event_id", 'applicant' FROM "applications"
ON CONFLICT ("user_id", "event_id", "role") DO NOTHING;
