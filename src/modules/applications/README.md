# Başvuru formu ve doğrulama (`applications`)

- **PDF maddeleri:** 03
- **Faz:** 3 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Dinamik başvuru formu (zorunlu/isteğe bağlı alanlar ayardan), Zod doğrulama, BAÜN e-posta doğrulaması, mükerrer başvuru engeli, süre içinde güncelleme, sonuç takibi, başvuru e-postası.
- **Kurallar / testler:** OBS yok: öğrenci durumu = e-posta doğrulaması + transkript incelemesi. `UNIQUE(event_id, user_id)`. Transkript `files` modülü üzerinden. Kabul 01.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
