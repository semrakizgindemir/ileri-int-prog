# Eğitim kampı yönetimi (`training`)

- **PDF maddeleri:** 06
- **Faz:** 4 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Eğitim planı (gün/saat/konum/süre), çoklu eğitmen/yardımcı, takvim ve değişiklik bildirimi, materyal paylaşımı (not, PDF, kod, video, bağlantı), soru-cevap, eğitim değerlendirmeleri.
- **Kurallar / testler:** Materyal erişimi yetkili katılımcılara. Dosyalar `files` modülünden.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
