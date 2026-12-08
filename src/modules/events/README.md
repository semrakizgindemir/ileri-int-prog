# Etkinlik, tema ve yapılandırma (`events`)

- **PDF maddeleri:** 02, 20, 18 (veri)
- **Faz:** 2 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Etkinlik (taslak/yayın/arşiv, yıl), aşamalar, kontenjanlar (programcı/tasarımcı), tarih/kurallar, etkinlik teması (logo, kapak, renk, font, ana sayfa düzeni), sponsor/eğitmen/SSS vitrin içeriği, genel `settings` mekanizması.
- **Kurallar / testler:** Hiçbir kontenjan/eşik/tarih/renk kaynak kodda sabit olmaz; buradan okunur (PDF 20). Yeni tema eski etkinliği etkilemez (kabul 20).

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
