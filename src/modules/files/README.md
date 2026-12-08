# Dosya depolama ve güvenliği (`files`)

- **PDF maddeleri:** 24
- **Faz:** 3 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Yükleme (tür/içerik/boyut), güvenli ad, özel depolama (yerel/Blob/R2 arkasında tek arayüz), kota, yetkili indirme, silme/saklama politikası.
- **Kurallar / testler:** Tüm modüller dosyayı buradan alır. Bkz. `.claude/skills/secure-uploads`. Kabul 06, 19.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
