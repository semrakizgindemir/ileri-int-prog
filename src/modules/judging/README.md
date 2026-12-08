# Jüri değerlendirmesi ve oylama (`judging`)

- **PDF maddeleri:** 13
- **Faz:** 6 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Etkinlik bazlı jüri atama, dinamik kriter/aralık/ağırlık, bağımsız değerlendirme, taslak, yazılı geri bildirim, eksik değerlendirme takibi, onaylı puan kilidi, nihai puan, eşitlik kuralı, çoklu ödül, planlı sonuç açıklama, halk favorisi oylaması.
- **Kurallar / testler:** Başka jürinin puanı değiştirilemez (kabul 14), hatalı ağırlıklar reddedilir (kabul 15), eş zamanlı oylar tutarlı kalır ve kötüye kullanım engellenir (kabul 24).

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
