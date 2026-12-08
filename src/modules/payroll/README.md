# Eğitmen ücretleri ve hakediş (`payroll`)

- **PDF maddeleri:** 07
- **Faz:** 4 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Kişi ve eğitim bazlı ücret tarifeleri, planlanan/gerçekleşen süre, organizatör onayı, otomatik hakediş, bekliyor/onaylandı/ödendi, ödeme kaydı, düzeltme geçmişi, maliyet raporu.
- **Kurallar / testler:** Onaylı hakediş korunur, düzeltme kayıt altına alınır (kabul 16, 17). Eğitmen yalnızca kendi hakedişini görür (kabul 18).

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
