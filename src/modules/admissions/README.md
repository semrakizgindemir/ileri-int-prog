# Kabul ve katılım onayı (`admissions`)

- **PDF maddeleri:** 05
- **Faz:** 3 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Kabul edilene otomatik hesap + e-posta, onay/ret, son tarih, süresi dolan davet, boş kontenjana yedek aday daveti.
- **Kurallar / testler:** Kontenjan transaction + kilit ile korunur (kabul 02). E-posta hatasında kabul kaydı korunur ve yeniden gönderilir (kabul 04); gönderim `notifications` outbox'ından.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
