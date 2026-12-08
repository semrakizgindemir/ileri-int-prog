# Yoklama ve devam zorunluluğu (`attendance`)

- **PDF maddeleri:** 08
- **Faz:** 4 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Oturum bazlı manuel ve süreli QR yoklama, mükerrer kayıt engeli, geç/mazeretli/mazeretsiz devamsızlık, devam oranı ve eşiği (ayardan), uyarılar, yoklama değişiklik geçmişi.
- **Kurallar / testler:** QR imzalı ve kısa ömürlü; süresi dolmuş QR reddedilir (kabul 08), mükerrer yoklama reddedilir (kabul 09). Mobil öncelikli arayüz.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
