# Medya ve sosyal paylaşım (`media`)

- **PDF maddeleri:** 15
- **Faz:** 7 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Fotoğraf/video paylaşımı, açıklama, beğeni, yorum, kişi/takım etiketleme, uygunsuz içerik bildirimi, moderasyon, albümler, etkinlik/tarih filtreleri, görünürlük, canlı duvar.
- **Kurallar / testler:** Yükleme güvenliği `files`; görünürlük izinleri (herkese açık / etkinliğe özel) sunucuda zorunlu.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
