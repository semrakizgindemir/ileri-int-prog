# Etkinlik arşivi (`archive`)

- **PDF maddeleri:** 18
- **Faz:** 8 (bkz. `docs/ROADMAP.md`)
- **Sorumluluk:** Tamamlanan etkinliğin kalıcı, kendi temasını koruyan sayfası: açıklama, tarihler, katılımcı/takım, organizatör, eğitmen/yardımcı, jüri, sponsor, program, yarışma teması; oyunlar, kazananlar, ödüller, sonuçlar, medya, istatistik; yıl bazlı arama/filtre.
- **Kurallar / testler:** Yeni etkinlikler geçmiş kayıtları değiştirmez; gizli/kişisel veri genel arşivde yayınlanmaz.

Katman düzeni: `schema.ts` → `repo.ts` → `service.ts` → `actions.ts` (+ `validation.ts`). Kurallar için `.claude/skills/new-module`.
