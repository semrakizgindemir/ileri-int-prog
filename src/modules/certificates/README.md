# Sertifika ve belgeler (`certificates`)

- **PDF maddeleri:** 16
- **Faz:** 7 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Katılımcı/eğitmen/yardımcı eğitmen/jüri/ödül belgeleri, etkinlik bazlı şablon, PDF üretimi, devam/katılım koşuluna göre otomatik tanımlama, benzersiz numara + QR ile doğrulama, iptal ve geçmiş belgeler.
- **Kurallar / testler:** İptal edilen belge doğrulamada geçersiz görünür (kabul 22). Numara tahmin edilemez olmalı.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
