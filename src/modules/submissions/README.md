# Oyun teslim ve yayınlama (`submissions`)

- **PDF maddeleri:** 12, 24
- **Faz:** 5 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Oyun kaydı (ad, açıklama, tür, motor, teknoloji, kapak, ekran görüntüsü, video, kaynak/GitHub, dosya/indirme, talimat), sürümlü teslim, son tarih kontrolü, jüriye giden sürümü kesinleştirme, organizatör onayıyla yayın, kalıcı oyun sayfası, HTML5 oyun izolasyonu.
- **Kurallar / testler:** Süre sonrası teslim engellenir (kabul 13). HTML5 oyunlar ayrı origin + sandbox iframe (kabul 23). Bkz. `.claude/skills/secure-uploads`.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
