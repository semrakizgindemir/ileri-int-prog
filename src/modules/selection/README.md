# Aday değerlendirme ve seçim (`selection`)

- **PDF maddeleri:** 04
- **Faz:** 3 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Filtreleme, transkript inceleme, GitHub API/portfolyo değerlendirme, organizatör bağımsız puanları ve özel notlar, dinamik kriter/ağırlık, 2.–3. sınıf ve önceki ret önceliği, sıralama, asil/yedek listeler, gerekçeli manuel seçim, dışa aktarma.
- **Kurallar / testler:** GitHub kesintisinde sistem çalışmaya devam eder (kabul 21). Ağırlıklar yapılandırılabilir. Kabul 03.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
